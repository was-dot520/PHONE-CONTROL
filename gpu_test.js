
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
    results.push({ name, success, details });
  }

  function errorText(error) {
    return error?.message || String(error);
  }

  try {
    // 1. WebGPU
    if (!navigator.gpu) {
      throw new Error("WebGPU не поддерживается.");
    }

    check("WebGPU", true, "API доступен");

    // 2. GPU-адаптер
    adapter = await navigator.gpu.requestAdapter();

    if (!adapter) {
      throw new Error("GPU-адаптер не найден.");
    }

    check("GPU-адаптер", true, "Адаптер обнаружен");

    const info = adapter.info || {};
    const limits = adapter.limits;

    // 3. Информация GPU
    check(
      "Информация GPU",
      true,
      `Производитель: ${info.vendor || "Неизвестен"}; ` +
      `Название: ${info.description || "Недоступно"}`
    );

    // 4. Функции
    const features = [...adapter.features];

    check(
      "Поддерживаемые функции",
      true,
      features.join(", ") || "Список пуст"
    );

    // 5. shader-f16
    const supportsF16 = adapter.features.has("shader-f16");

    check(
      "16-битные вычисления",
      supportsF16,
      supportsF16 ? "shader-f16 доступен" : "Не поддерживается"
    );

    // 6. Ограничения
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

    // 7. Создание устройства
    device = await adapter.requestDevice();

    check(
      "Создание GPU-устройства",
      true,
      "Устройство создано"
    );

    // 8. Небольшие буферы
    const inputA = new Float32Array([2, 4, 6, 8]);
    const inputB = new Float32Array([1, 3, 5, 7]);

    const size = inputA.byteLength;

    bufferA = device.createBuffer({
      size,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST
    });

    bufferB = device.createBuffer({
      size,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST
    });

    bufferResult = device.createBuffer({
      size,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC
    });

    readBuffer = device.createBuffer({
      size,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ
    });

    device.queue.writeBuffer(bufferA, 0, inputA);
    device.queue.writeBuffer(bufferB, 0, inputB);

    check("Создание буферов", true, "Буферы созданы");

    // 9. Вычисление на GPU
    const shader = device.createShaderModule({
      code: `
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
      `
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
        { binding: 0, resource: { buffer: bufferA } },
        { binding: 1, resource: { buffer: bufferB } },
        { binding: 2, resource: { buffer: bufferResult } }
      ]
    });

    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass();

    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindGroup);
    pass.dispatchWorkgroups(1);
    pass.end();

    encoder.copyBufferToBuffer(
      bufferResult, 0,
      readBuffer, 0,
      size
    );

    device.queue.submit([encoder.finish()]);

    await device.queue.onSubmittedWorkDone();
    await readBuffer.mapAsync(GPUMapMode.READ);

    const output = new Float32Array(
      readBuffer.getMappedRange().slice(0)
    );

    const expected = [3, 7, 11, 15];

    const calculationPassed = expected.every(
      (value, index) => output[index] === value
    );

    check(
      "Вычислительный шейдер",
      true,
      "Вычисление выполнено"
    );

    check(
      "Результат вычислений",
      calculationPassed,
      `Получено: ${Array.from(output).join(", ")}`
    );

    readBuffer.unmap();

    // 10. Проверка ошибок
    device.pushErrorScope("validation");

    const validationError = await device.popErrorScope();

    check(
      "Ошибки GPU",
      validationError === null,
      validationError
        ? errorText(validationError)
        : "Ошибок в проверенной операции нет"
    );

    const elapsed = Math.round(performance.now() - startTime);

    const passed = results.filter(item => item.success).length;

    const report = results.map((item, index) =>
      `${index + 1}. ${item.success ? "✓" : "✗"} ${item.name}\n${item.details}`
    ).join("\n\n");

    return {
      success: results.every(item => item.success),
      available: true,
      gpu: info.description || "Название недоступно",
      vendor: info.vendor || "Неизвестен",
      message:
        "КОМПЛЕКСНАЯ ПРОВЕРКА GPU\n\n" +
        report +
        `\n\nИТОГ: ${passed}/${results.length} проверок успешно` +
        `\nВремя: ${elapsed} мс` +
        "\nМодель ИИ не запускалась."
    };

  } catch (error) {
    check("Общая ошибка", false, errorText(error));

    return {
      success: false,
      available: !!device,
      message:
        "ПРОВЕРКА ПРЕРВАНА\n\n" +
        results.map(item =>
          `${item.success ? "✓" : "✗"} ${item.name}\n${item.details}`
        ).join("\n\n") +
        "\nМодель ИИ не запускалась."
    };

  } finally {
    for (const buffer of [
      bufferA,
      bufferB,
      bufferResult,
      readBuffer
    ]) {
      if (buffer) buffer.destroy();
    }

    if (device) device.destroy();
  }
}

export default testGPU;
