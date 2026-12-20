
const CONFIG = {
  WORKGROUP_SIZE: 64,

  // Ограничиваем нагрузку, чтобы не перегружать телефон.
  TEST_SIZES: [1024, 16384, 65536, 131072],
  REPETITIONS: 5,

  // Максимальная продолжительность нагрузочной проверки.
  STABILITY_DURATION_MS: 5000,
  MAX_STABILITY_ITERATIONS: 100,

  // Пауза между нагрузочными итерациями.
  PAUSE_BETWEEN_TESTS_MS: 30,

  FLOAT_TOLERANCE: 0.0001
};

let stopRequested = false;
let activeDevice = null;

const SHADER = `
struct Data {
  values: array<f32>,
};

@group(0) @binding(0)
var<storage, read> inputA: Data;

@group(0) @binding(1)
var<storage, read> inputB: Data;

@group(0) @binding(2)
var<storage, read_write> output: Data;

@compute @workgroup_size(${CONFIG.WORKGROUP_SIZE})
fn main(
  @builtin(global_invocation_id) id: vec3<u32>
) {
  let i = id.x;

  if (i >= arrayLength(&output.values)) {
    return;
  }

  let a = inputA.values[i];
  let b = inputB.values[i];

  let sum = a + b;
  let product = a * b;
  let difference = (a - b) * 0.5;

  output.values[i] = sum + product + difference;
}
`;

function createReport() {
  const lines = [];

  function add(text = "") {
    lines.push(String(text));
  }

  return {
    add,
    getText() {
      return lines.join("\n");
    }
  };
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function createArray(size, multiplier) {
  const data = new Float32Array(size);

  for (let i = 0; i < size; i++) {
    data[i] = ((i % 100) + 1) * multiplier;
  }

  return data;
}

function expectedValue(a, b) {
  return a + b + a * b + (a - b) * 0.5;
}

function checkResults(actual, a, b) {
  if (actual.length !== a.length || actual.length !== b.length) {
    return {
      success: false,
      errors: 1,
      message: "Размеры массивов не совпадают"
    };
  }

  let errors = 0;
  let maxDifference = 0;

  for (let i = 0; i < actual.length; i++) {
    const expected = expectedValue(a[i], b[i]);
    const difference = Math.abs(actual[i] - expected);

    if (!Number.isFinite(actual[i]) ||
        difference > CONFIG.FLOAT_TOLERANCE) {
      errors++;
    }

    maxDifference = Math.max(maxDifference, difference);
  }

  return {
    success: errors === 0,
    errors,
    maxDifference
  };
}

async function runWorkload(device, pipeline, size) {
  const a = createArray(size, 0.5);
  const b = createArray(size, 0.25);

  const bytes = size * Float32Array.BYTES_PER_ELEMENT;

  const bufferA = device.createBuffer({
    size: bytes,
    usage: GPUBufferUsage.STORAGE |
           GPUBufferUsage.COPY_DST
  });

  const bufferB = device.createBuffer({
    size: bytes,
    usage: GPUBufferUsage.STORAGE |
           GPUBufferUsage.COPY_DST
  });

  const outputBuffer = device.createBuffer({
    size: bytes,
    usage: GPUBufferUsage.STORAGE |
           GPUBufferUsage.COPY_SRC
  });

  const readBuffer = device.createBuffer({
    size: bytes,
    usage: GPUBufferUsage.COPY_DST |
           GPUBufferUsage.MAP_READ
  });

  try {
    device.queue.writeBuffer(bufferA, 0, a);
    device.queue.writeBuffer(bufferB, 0, b);

    const bindGroup = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: bufferA } },
        { binding: 1, resource: { buffer: bufferB } },
        { binding: 2, resource: { buffer: outputBuffer } }
      ]
    });

    const commandEncoder = device.createCommandEncoder();

    const pass = commandEncoder.beginComputePass();

    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindGroup);

    pass.dispatchWorkgroups(
      Math.ceil(size / CONFIG.WORKGROUP_SIZE)
    );

    pass.end();

    commandEncoder.copyBufferToBuffer(
      outputBuffer,
      0,
      readBuffer,
      0,
      bytes
    );

    const start = performance.now();

    device.queue.submit([commandEncoder.finish()]);
    await device.queue.onSubmittedWorkDone();

    const elapsed = performance.now() - start;

    await readBuffer.mapAsync(GPUMapMode.READ);

    const mapped = readBuffer.getMappedRange();
    const result = new Float32Array(mapped.slice(0));

    readBuffer.unmap();

    const validation = checkResults(result, a, b);

    return {
      success: validation.success,
      elapsed,
      errors: validation.errors,
      maxDifference: validation.maxDifference
    };
  } finally {
    bufferA.destroy();
    bufferB.destroy();
    outputBuffer.destroy();
    readBuffer.destroy();
  }
}

export async function stopTest() {
  stopRequested = true;

  if (activeDevice) {
    try {
      activeDevice.destroy();
    } catch {}
  }

  return "Запрошена остановка GPU TEST 3.0.";
}

export default async function testGPU() {
  stopRequested = false;

  const report = createReport();

  let device = null;
  let successCount = 0;
  let totalCount = 0;

  function check(name, success, details = "") {
    totalCount++;

    if (success) successCount++;

    report.add(
      `${success ? "✓" : "✗"} ${name}` +
      (details ? ` — ${details}` : "")
    );
  }

  function stopped() {
    if (stopRequested) {
      throw new Error("Тест остановлен пользователем.");
    }
  }

  try {
    report.add("GPU TEST 3.0 — STABILITY & STRESS TEST");
    report.add("======================================");

    check(
      "WebGPU API",
      !!navigator.gpu,
      navigator.gpu ? "Доступен" : "Недоступен"
    );

    stopped();

    if (!navigator.gpu) {
      throw new Error("WebGPU недоступен.");
    }

    const adapter = await navigator.gpu.requestAdapter();

    check("GPU-адаптер", !!adapter);

    if (!adapter) {
      throw new Error("GPU-адаптер не найден.");
    }

    const info = adapter.info || {};

    report.add("Производитель: " + (info.vendor || "Недоступно"));
    report.add("Название: " + (info.device || "Недоступно"));

    check(
      "FP16",
      adapter.features.has("shader-f16"),
      adapter.features.has("shader-f16")
        ? "shader-f16 поддерживается"
        : "shader-f16 не поддерживается"
    );

    const limits = adapter.limits;

    check(
      "GPU limits",
      limits.maxBufferSize >= 1024 * 1024,
      "maxBufferSize: " + limits.maxBufferSize
    );

    stopped();

    device = await adapter.requestDevice();
    activeDevice = device;

    check("Создание GPU-устройства", !!device);

    device.lost.then(info => {
      if (device === activeDevice) {
        report.add(
          "ПРЕДУПРЕЖДЕНИЕ: GPU-устройство потеряно: " +
          info.message
        );
      }
    });

    const shaderModule = device.createShaderModule({
      code: SHADER
    });

    const compilation = await shaderModule.getCompilationInfo();

    const shaderErrors = compilation.messages.filter(
      message => message.type === "error"
    );

    check(
      "Компиляция шейдера",
      shaderErrors.length === 0,
      shaderErrors.length
        ? shaderErrors.map(e => e.message).join("; ")
        : "Ошибок нет"
    );

    if (shaderErrors.length) {
      throw new Error("Ошибка компиляции WGSL.");
    }

    const pipeline = await device.createComputePipelineAsync({
      layout: "auto",
      compute: {
        module: shaderModule,
        entryPoint: "main"
      }
    });

    check("Compute Pipeline", !!pipeline);

    stopped();

    // Проверка всех размеров массива.
    for (const size of CONFIG.TEST_SIZES) {
      stopped();

      report.add("");
      report.add(`--- НАГРУЗКА ${size} ЭЛЕМЕНТОВ ---`);

      const times = [];
      let levelSuccess = true;

      for (let repetition = 0;
           repetition < CONFIG.REPETITIONS;
           repetition++) {
        stopped();

        const result = await runWorkload(
          device,
          pipeline,
          size
        );

        times.push(result.elapsed);

        if (!result.success) {
          levelSuccess = false;
        }

        report.add(
          `Повтор ${repetition + 1}: ` +
          `${result.elapsed.toFixed(2)} мс; ` +
          `ошибок данных: ${result.errors}`
        );

        await sleep(CONFIG.PAUSE_BETWEEN_TESTS_MS);
      }

      const average =
        times.reduce((sum, value) => sum + value, 0) /
        times.length;

      const best = Math.min(...times);
      const worst = Math.max(...times);

      check(
        `Производительность ${size}`,
        levelSuccess,
        `Среднее ${average.toFixed(2)} мс; ` +
        `лучшее ${best.toFixed(2)} мс; ` +
        `худшее ${worst.toFixed(2)} мс`
      );
    }

    // Проверка стабильности.
    report.add("");
    report.add("--- ПРОВЕРКА СТАБИЛЬНОСТИ ---");

    const stabilityStart = performance.now();

    let iterations = 0;
    let stabilityErrors = 0;
    let stabilityTimes = [];

    while (
      performance.now() - stabilityStart <
        CONFIG.STABILITY_DURATION_MS &&
      iterations < CONFIG.MAX_STABILITY_ITERATIONS
    ) {
      stopped();

      const result = await runWorkload(
        device,
        pipeline,
        16384
      );

      iterations++;
      stabilityTimes.push(result.elapsed);

      if (!result.success) {
        stabilityErrors++;
      }

      if (iterations % 10 === 0) {
        report.add(
          `Выполнено итераций: ${iterations}`
        );
      }

      await sleep(CONFIG.PAUSE_BETWEEN_TESTS_MS);
    }

    const stabilityDuration =
      performance.now() - stabilityStart;

    const stabilityAverage = stabilityTimes.length
      ? stabilityTimes.reduce((sum, value) => sum + value, 0) /
        stabilityTimes.length
      : 0;

    check(
      "Длительная стабильность",
      stabilityErrors === 0 && iterations > 0,
      `${iterations} итераций; ` +
      `${stabilityErrors} ошибок; ` +
      `${stabilityDuration.toFixed(0)} мс`
    );

    report.add(
      `Среднее время стабильностного теста: ` +
      `${stabilityAverage.toFixed(2)} мс`
    );

    stopped();

    check(
      "GPU-устройство доступно",
      device === activeDevice,
      "Сеанс тестирования завершён"
    );

  } catch (error) {
    report.add("");
    report.add("ОШИБКА: " + error.message);

    if (stopRequested) {
      report.add("Тест был остановлен.");
    }

  } finally {
    if (device) {
      try {
        device.destroy();
      } catch {}
    }

    activeDevice = null;
  }

  report.add("");
  report.add("========== ИТОГ ==========");
  report.add(`Успешно: ${successCount}/${totalCount}`);
  report.add("Общее время: диагностика завершена");
  report.add("Модель ИИ не запускалась.");

  return {
    success: successCount === totalCount,
    message: report.getText(),
    gpu: "Название недоступно",
    vendor: "arm"
  };
}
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
