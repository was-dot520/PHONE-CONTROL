
async function testGPU() {
  const startedAt = performance.now();

  let adapter = null;
  let device = null;
  let shader = null;
  let pipeline = null;

  const checks = [];
  const benchmarks = [];

  const WORKGROUP_SIZE = 64;
  const REPETITIONS = 3;

  // Три уровня нагрузки: маленький, средний, большой.
  const TEST_SIZES = [1024, 16384, 65536];

  function addCheck(name, success, details = "") {
    checks.push({ name, success, details });
  }

  function errorMessage(error) {
    return error?.message || String(error);
  }

  function formatTime(value) {
    return value.toFixed(2) + " мс";
  }

  function makeInputs(size) {
    const a = new Float32Array(size);
    const b = new Float32Array(size);

    for (let i = 0; i < size; i++) {
      a[i] = (i % 101) * 0.25;
      b[i] = (i % 37) * 0.5;
    }

    return { a, b };
  }

  function validateOutput(a, b, output) {
    const tolerance = 0.00001;

    for (let i = 0; i < a.length; i++) {
      const offset = i * 3;

      const expectedAdd = a[i] + b[i];
      const expectedMultiply = a[i] * b[i];
      const expectedSubtract = (a[i] - b[i]) * 0.5;

      if (
        Math.abs(output[offset] - expectedAdd) > tolerance ||
        Math.abs(output[offset + 1] - expectedMultiply) > tolerance ||
        Math.abs(output[offset + 2] - expectedSubtract) > tolerance
      ) {
        return {
          success: false,
          index: i,
          expected: [
            expectedAdd,
            expectedMultiply,
            expectedSubtract
          ],
          actual: [
            output[offset],
            output[offset + 1],
            output[offset + 2]
          ]
        };
      }
    }

    return { success: true };
  }

  async function runWorkload(size) {
    let bufferA = null;
    let bufferB = null;
    let bufferOutput = null;
    let readBuffer = null;

    let validationError = null;

    try {
      const input = makeInputs(size);

      const inputBytes = size * 4;
      const outputBytes = size * 3 * 4;

      if (
        inputBytes > device.limits.maxStorageBufferBindingSize ||
        outputBytes > device.limits.maxStorageBufferBindingSize ||
        outputBytes > device.limits.maxBufferSize
      ) {
        throw new Error("Размер теста превышает ограничения GPU.");
      }

      device.pushErrorScope("validation");

      bufferA = device.createBuffer({
        size: inputBytes,
        usage:
          GPUBufferUsage.STORAGE |
          GPUBufferUsage.COPY_DST
      });

      bufferB = device.createBuffer({
        size: inputBytes,
        usage:
          GPUBufferUsage.STORAGE |
          GPUBufferUsage.COPY_DST
      });

      bufferOutput = device.createBuffer({
        size: outputBytes,
        usage:
          GPUBufferUsage.STORAGE |
          GPUBufferUsage.COPY_SRC
      });

      readBuffer = device.createBuffer({
        size: outputBytes,
        usage:
          GPUBufferUsage.COPY_DST |
          GPUBufferUsage.MAP_READ
      });

      device.queue.writeBuffer(bufferA, 0, input.a);
      device.queue.writeBuffer(bufferB, 0, input.b);

      const bindGroup = device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          {
            binding: 0,
            resource: { buffer: bufferA }
          },
          {
            binding: 1,
            resource: { buffer: bufferB }
          },
          {
            binding: 2,
            resource: { buffer: bufferOutput }
          }
        ]
      });

      const times = [];
      let lastOutput = null;

      for (let repetition = 0; repetition < REPETITIONS; repetition++) {
        const start = performance.now();

        const encoder = device.createCommandEncoder();
        const pass = encoder.beginComputePass();

        pass.setPipeline(pipeline);
        pass.setBindGroup(0, bindGroup);

        pass.dispatchWorkgroups(
          Math.ceil(size / WORKGROUP_SIZE)
        );

        pass.end();

        encoder.copyBufferToBuffer(
          bufferOutput,
          0,
          readBuffer,
          0,
          outputBytes
        );

        device.queue.submit([encoder.finish()]);

        await readBuffer.mapAsync(GPUMapMode.READ);

        lastOutput = new Float32Array(
          readBuffer.getMappedRange().slice(0)
        );

        readBuffer.unmap();

        times.push(performance.now() - start);
      }

      validationError = await device.popErrorScope();

      if (validationError) {
        throw new Error(
          "Ошибка GPU: " + errorMessage(validationError)
        );
      }

      const validation = validateOutput(
        input.a,
        input.b,
        lastOutput
      );

      if (!validation.success) {
        throw new Error(
          "Неверный результат на элементе " +
          validation.index +
          ". Ожидалось: " +
          validation.expected.join(", ") +
          ". Получено: " +
          validation.actual.join(", ")
        );
      }

      const average =
        times.reduce((sum, value) => sum + value, 0) /
        times.length;

      const minimum = Math.min(...times);
      const maximum = Math.max(...times);

      // Учитываем чтение двух входов, запись трёх результатов
      // и копирование результатов для чтения CPU.
      const transferredBytes = size * 32;
      const throughputMBs =
        (transferredBytes / (average / 1000)) /
        (1024 * 1024);

      return {
        success: true,
        size,
        average,
        minimum,
        maximum,
        throughputMBs,
        details:
          "Элементов: " + size +
          "\nПовторов: " + REPETITIONS +
          "\nСреднее время: " + formatTime(average) +
          "\nЛучшее время: " + formatTime(minimum) +
          "\nХудшее время: " + formatTime(maximum) +
          "\nПроверка результатов: успешно" +
          "\nЭффективная скорость обмена: " +
          throughputMBs.toFixed(2) + " МБ/с"
      };

    } catch (error) {
      if (!validationError) {
        try {
          validationError = await device.popErrorScope();
        } catch (_) {}
      }

      return {
        success: false,
        size,
        details: errorMessage(error)
      };

    } finally {
      for (const buffer of [
        bufferA,
        bufferB,
        bufferOutput,
        readBuffer
      ]) {
        if (buffer) buffer.destroy();
      }
    }
  }

  try {
    // 1. Проверка WebGPU.
    if (!navigator.gpu) {
      throw new Error("WebGPU не поддерживается.");
    }

    addCheck("WebGPU API", true, "API доступен");

    // 2. Поиск адаптера.
    adapter = await navigator.gpu.requestAdapter();

    if (!adapter) {
      throw new Error("GPU-адаптер не найден.");
    }

    addCheck("GPU-адаптер", true, "Адаптер обнаружен");

    const info = adapter.info || {};
    const features = [...adapter.features];
    const limits = adapter.limits;

    addCheck(
      "Информация GPU",
      true,
      "Производитель: " + (info.vendor || "Неизвестен") +
      "\nНазвание: " + (info.description || "Недоступно")
    );

    addCheck(
      "Поддерживаемые функции",
      true,
      features.join(", ")
    );

    const supportsF16 = adapter.features.has("shader-f16");

    addCheck(
      "Поддержка FP16",
      supportsF16,
      supportsF16
        ? "shader-f16 доступен"
        : "shader-f16 не поддерживается"
    );

    addCheck(
      "Ограничения GPU",
      true,
      JSON.stringify({
        maxBufferSize: limits.maxBufferSize,
        maxStorageBufferBindingSize:
          limits.maxStorageBufferBindingSize,
        maxComputeWorkgroupStorageSize:
          limits.maxComputeWorkgroupStorageSize,
        maxComputeInvocationsPerWorkgroup:
          limits.maxComputeInvocationsPerWorkgroup,
        maxComputeWorkgroupsPerDimension:
          limits.maxComputeWorkgroupsPerDimension
      }, null, 2)
    );

    // 3. Создание GPU-устройства.
    device = await adapter.requestDevice();

    addCheck(
      "Создание GPU-устройства",
      true,
      "Устройство успешно создано"
    );

    // 4. Проверка шейдера.
    const shaderCode = `
      @group(0) @binding(0)
      var<storage, read> a: array<f32>;

      @group(0) @binding(1)
      var<storage, read> b: array<f32>;

      @group(0) @binding(2)
      var<storage, read_write> output: array<f32>;

      @compute @workgroup_size(64)
      fn main(
        @builtin(global_invocation_id) id: vec3<u32>
      ) {
        let i = id.x;

        if (i < arrayLength(&a)) {
          let x = a[i];
          let y = b[i];

          output[i * 3u] = x + y;
          output[i * 3u + 1u] = x * y;
          output[i * 3u + 2u] = (x - y) * 0.5;
        }
      }
    `;

    device.pushErrorScope("validation");

    shader = device.createShaderModule({
      code: shaderCode
    });

    const compilation = await shader.getCompilationInfo();

    const shaderErrors = compilation.messages.filter(
      message => message.type === "error"
    );

    if (shaderErrors.length > 0) {
      throw new Error(
        shaderErrors.map(item => item.message).join("\n")
      );
    }

    pipeline = device.createComputePipeline({
      layout: "auto",
      compute: {
        module: shader,
        entryPoint: "main"
      }
    });

    const pipelineError = await device.popErrorScope();

    if (pipelineError) {
      throw new Error(errorMessage(pipelineError));
    }

    addCheck(
      "Компиляция Compute Shader",
      true,
      "Шейдер успешно скомпилирован"
    );

    addCheck(
      "Создание Compute Pipeline",
      true,
      "Вычислительный конвейер создан"
    );

    // 5. Три уровня вычислительной нагрузки.
    for (const size of TEST_SIZES) {
      const result = await runWorkload(size);

      benchmarks.push(result);

      addCheck(
        "Тест производительности: " + size + " элементов",
        result.success,
        result.details
      );
    }

    // 6. Проверка повторяемости.
    const successfulTests = benchmarks.filter(
      result => result.success
    );

    addCheck(
      "Повторяемость вычислений",
      successfulTests.length === TEST_SIZES.length,
      successfulTests.length + "/" +
      TEST_SIZES.length +
      " уровней нагрузки выполнено"
    );

    // 7. Итог.
    const totalTime = performance.now() - startedAt;

    const passed = checks.filter(
      item => item.success
    ).length;

    const total = checks.length;

    const fastest = successfulTests.length
      ? successfulTests.reduce((best, item) =>
          item.average < best.average ? item : best
        )
      : null;

    const slowest = successfulTests.length
      ? successfulTests.reduce((worst, item) =>
          item.average > worst.average ? item : worst
        )
      : null;

    const report = checks.map((item, index) =>
      (index + 1) + ". " +
      (item.success ? "✓ " : "✗ ") +
      item.name + "\n" +
      item.details
    ).join("\n\n");

    return {
      success: passed === total,
      available: true,
      gpu: info.description || "Название недоступно",
      vendor: info.vendor || "Неизвестен",
      message:
        "GPU TEST 2.0 — КОМПЛЕКСНАЯ ДИАГНОСТИКА\n\n" +
        report +
        "\n\n========== ИТОГ ==========\n" +
        "Успешно: " + passed + "/" + total +
        "\nОбщее время: " + formatTime(totalTime) +
        (fastest
          ? "\nСамый быстрый уровень: " +
            fastest.size + " элементов (" +
            formatTime(fastest.average) + ")"
          : "") +
        (slowest
          ? "\nСамый медленный уровень: " +
            slowest.size + " элементов (" +
            formatTime(slowest.average) + ")"
          : "") +
        "\nМодель ИИ не запускалась."
    };

  } catch (error) {
    addCheck(
      "Критическая ошибка",
      false,
      errorMessage(error)
    );

    return {
      success: false,
      available: !!device,
      message:
        "GPU TEST 2.0 — ПРОВЕРКА ПРЕРВАНА\n\n" +
        checks.map((item, index) =>
          (index + 1) + ". " +
          (item.success ? "✓ " : "✗ ") +
          item.name + "\n" +
          item.details
        ).join("\n\n") +
        "\nМодель ИИ не запускалась."
    };

  } finally {
    if (device) {
      device.destroy();
    }
  }
}

export default testGPU;
