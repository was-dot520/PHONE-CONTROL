
async function testGPU() {
  let adapter = null;
  let device = null;
  let bufferA = null;
  let bufferB = null;
  let bufferResult = null;
  let readBuffer = null;

  const results = [];
  const startTime = performance.now();

  function check(name, success, details = "") {
    results.push({
      name,
      success,
      details
    });
  }

  function errorText(error) {
    return error?.message || String(error);
  }

  try {
    // 1. Проверка WebGPU
    if (!navigator.gpu) {
      throw new Error("WebGPU не поддерживается браузером.");
    }

    check("WebGPU", true, "API доступен");

    // 2. Получение адаптера
    adapter = await navigator.gpu.requestAdapter();

    if (!adapter) {
      throw new Error("GPU-адаптер не найден.");
    }

    check("GPU-адаптер", true, "Адаптер обнаружен");

    // 3. Информация об устройстве
    const info = adapter.info || {};

    check(
      "Информация GPU",
      true,
      `Производитель: ${info.vendor || "Неизвестен"}; ` +
      `Название: ${info.description || "Недоступно"}`
    );

    // 4. Поддерживаемые функции
    const features = [...adapter.features];

    check(
      "Функции GPU",
      true,
      features.length
        ? features.join(", ")
        : "Список пуст"
    );

    // 5. Проверка shader-f16
    check(
      "16-битные вычисления",
      adapter.features.has("shader-f16"),
      adapter.features.has("shader-f16")
        ? "shader-f16 поддерживается"
        : "shader-f16 не поддерживается"
    );

    // 6. Ограничения
    const limits = adapter.limits;

    check(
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

    // 7. Создание GPU-устройства
    device = await adapter.requestDevice();

    check(
      "Создание GPU-устройства",
      true,
      "Устройство успешно создано"
    );

    // 8. Создание небольших буферов
    const inputA = new Float32Array([2, 4, 6, 8]);
    const inputB = new Float32Array([1, 3, 5, 7]);

    const bufferSize = inputA.byteLength;

    bufferA = device.createBuffer({
      size: bufferSize,
      usage:
        GPUBufferUsage.STORAGE |
        GPUBufferUsage.COPY_DST
    });

    bufferB = device.createBuffer({
      size: bufferSize,
      usage:
        GPUBufferUsage.STORAGE |
        GPUBufferUsage.COPY_DST
    });

    bufferResult = device.createBuffer({
      size: bufferSize,
      usage:
        GPUBufferUsage.STORAGE |
        GPUBufferUsage.COPY_SRC
    });

    readBuffer = device.createBuffer({
      size: bufferSize,
      usage:
        GPUBufferUsage.COPY_DST |
        GPUBufferUsage.MAP_READ
    });

    device.queue.writeBuffer(bufferA, 0, inputA);
    device.queue.writeBuffer(bufferB, 0, inputB);

    check(
      "Создание буферов",
      true,
      "Четыре небольших буфера созданы"
    );

    // 9. Вычислительный шейдер
    const shaderCode = `
      @group(0) @binding(0)
      var<storage, read> a: array<f32>;

      @group(0) @binding(1)
      var<storage, read> b: array<f32>;

      @group(0) @binding(2)
      var<storage, read_write> result: array<f32>;

      @compute @workgroup_size(4)
      fn main(@builtin(global_invocation_id) id: vec3<u32>) {
        let i = id.x;

        if (i < 4u) {
          result[i] = a[i] + b[i];
        }
      }
    `;

    const shader = device.createShaderModule({
      code: shaderCode
    });

    const pipeline = device.createComputePipeline({
      layout: "auto",
      compute: {
        module: shader,
        entryPoint: "main"
      }
    });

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
          resource: { buffer: bufferResult }
        }
      ]
    });

    const encoder = device.createCommandEncoder();

    const pass = encoder.beginComputePass();

    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindGroup);
    pass.dispatchWorkgroups(1);
    pass.end();

    encoder.copyBufferToBuffer(
      bufferResult,
      0,
      readBuffer,
      0,
      bufferSize
    );

    device.queue.submit([encoder.finish()]);

    check(
      "Вычислительный шейдер",
      true,
      "Команда вычисления отправлена GPU"
    );

    // Читаем результат
    await device.queue.onSubmittedWorkDone();

    await readBuffer.mapAsync(GPUMapMode.READ);

    const data = new Float32Array(
      readBuffer.getMappedRange().slice(0)
    );

    const expected = [3, 7, 11, 15];

    const calculationPassed = expected.every(
      (value, index) => data[index] === value
    );

    check(
      "Результат вычислений",
      calculationPassed,
      `Получено: ${Array.from(data).join(", ")}`
    );

    readBuffer.unmap();

    // 10. Проверка ошибок GPU
    device.pushErrorScope("validation");

    const validationError =
      await device.popErrorScope();

    check(
      "Проверка ошибок GPU",
      validationError === null,
      validationError
        ? errorText(validationError)
        : "Ошибок в проверенной операции нет"
    );

    const elapsed = Math.round(
      performance.now() - startTime
    );

    const passed = results.filter(
      item => item.success
    ).length;

    const report = results.map((item, index) => {
      return (
        `${index + 1}. ${item.success ? "✓" : "✗"} ` +
        `${item.name}\n${item.details}`
      );
    }).join("\n\n");

    return {
      success: results.every(item => item.success),
      available: true,
      gpu: info.description || "Название недоступно",
      vendor: info.vendor || "Неизвестен",
      message:
        "КОМПЛЕКСНАЯ ПРОВЕРКА GPU\n\n" +
        report +
        `\n\nИТОГ: ${passed}/${results.length} проверок успешно` +
        `\nВремя проверки: ${elapsed} мс` +
        "\nМодель ИИ не запускалась."
    };

  } catch (error) {
    results.push({
      name: "Общая ошибка",
      success: false,
      details: errorText(error)
    });

    return {
      success: false,
      available: !!device,
      message:
        "ПРОВЕРКА GPU ПРЕРВАНА\n\n" +
        results.map(item =>
          `${item.success ? "✓" : "✗"} ${item.name}\n${item.details}`
        ).join("\n\n") +
        "\n\nМодель ИИ не запускалась."
    };

  } finally {
    for (const buffer of [
      bufferA,
      bufferB,
      bufferResult,
      readBuffer
    ]) {
      if (buffer) {
        buffer.destroy();
      }
    }

    if (device) {
      device.destroy();
    }
  }
}

export default testGPU;
