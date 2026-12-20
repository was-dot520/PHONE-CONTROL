
"use strict";

// ==========================================
// PHONE CONTROL — GPU TEST 3.1
// Stability + Compute + Data Validation
// ==========================================

const CONFIG = {
  WORKGROUP_SIZE: 64,
  TEST_SIZES: [1024, 16384, 65536, 131072],
  REPETITIONS: 5,
  STABILITY_DURATION_MS: 5000,
  MAX_STABILITY_ITERATIONS: 100,
  PAUSE_BETWEEN_TESTS_MS: 30,
  FLOAT_TOLERANCE: 0.0001
};

let stopRequested = false;
let activeDevice = null;
let testRunning = false;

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
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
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

  return {
    add(text = "") {
      lines.push(String(text));
    },

    getText() {
      return lines.join("\n");
    }
  };
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function checkStopped() {
  if (stopRequested) {
    throw new Error("Тест остановлен пользователем.");
  }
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

function validateResults(actual, a, b) {
  if (
    actual.length !== a.length ||
    actual.length !== b.length
  ) {
    return {
      success: false,
      errors: actual.length,
      maxDifference: Infinity
    };
  }

  let errors = 0;
  let maxDifference = 0;

  for (let i = 0; i < actual.length; i++) {
    const expected = expectedValue(a[i], b[i]);
    const difference = Math.abs(actual[i] - expected);

    if (
      !Number.isFinite(actual[i]) ||
      difference > CONFIG.FLOAT_TOLERANCE
    ) {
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

// ==========================================
// GPU WORKLOAD
// ==========================================

async function runWorkload(device, pipeline, size) {
  checkStopped();

  const a = createArray(size, 0.5);
  const b = createArray(size, 0.25);

  const bytes = size * Float32Array.BYTES_PER_ELEMENT;

  let bufferA;
  let bufferB;
  let outputBuffer;
  let readBuffer;

  try {
    bufferA = device.createBuffer({
      size: bytes,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST
    });

    bufferB = device.createBuffer({
      size: bytes,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST
    });

    outputBuffer = device.createBuffer({
      size: bytes,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC
    });

    readBuffer = device.createBuffer({
      size: bytes,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ
    });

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

    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass();

    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindGroup);
    pass.dispatchWorkgroups(
      Math.ceil(size / CONFIG.WORKGROUP_SIZE)
    );
    pass.end();

    encoder.copyBufferToBuffer(
      outputBuffer, 0,
      readBuffer, 0,
      bytes
    );

    const start = performance.now();

    device.queue.submit([encoder.finish()]);
    await device.queue.onSubmittedWorkDone();

    const elapsed = performance.now() - start;

    checkStopped();

    await readBuffer.mapAsync(GPUMapMode.READ);

    const mapped = readBuffer.getMappedRange();
    const result = new Float32Array(mapped.slice(0));

    readBuffer.unmap();

    checkStopped();

    const validation = validateResults(result, a, b);

    return {
      success: validation.success,
      elapsed,
      errors: validation.errors,
      maxDifference: validation.maxDifference
    };

  } finally {
    for (const buffer of [
      bufferA,
      bufferB,
      outputBuffer,
      readBuffer
    ]) {
      if (buffer) {
        try {
          buffer.destroy();
        } catch {}
      }
    }
  }
}

// ==========================================
// STOP TEST
// ==========================================

export async function stopTest() {
  if (!testRunning) {
    return "GPU-тест сейчас не выполняется.";
  }

  stopRequested = true;

  return "Запрошена остановка GPU TEST 3.1.";
}

// ==========================================
// MAIN TEST
// ==========================================

export default async function testGPU() {
  if (testRunning) {
    return {
      success: false,
      available: !!navigator.gpu,
      message: "GPU-тест уже выполняется."
    };
  }

  testRunning = true;
  stopRequested = false;

  const report = createReport();

  let device = null;
  let adapterInfo = {};

  let successCount = 0;
  let totalCount = 0;

  // Объявлена снаружи try — доступна итоговому отчёту.
  const successfulLevels = [];

  let testFailed = false;

  const startedAt = performance.now();

  function check(name, success, details = "") {
    totalCount++;

    if (success) {
      successCount++;
    } else {
      testFailed = true;
    }

    report.add(
      `${success ? "✓" : "✗"} ${name}` +
      (details ? " — " + details : "")
    );
  }

  try {
    report.add("GPU TEST 3.1 — STABILITY & COMPUTE");
    report.add("===================================");

    check("WebGPU API", !!navigator.gpu);

    checkStopped();

    if (!navigator.gpu) {
      throw new Error("WebGPU недоступен.");
    }

    const adapter = await navigator.gpu.requestAdapter();

    check("GPU-адаптер", !!adapter);

    if (!adapter) {
      throw new Error("GPU-адаптер не найден.");
    }

    adapterInfo = adapter.info || {};

    report.add("Производитель: " + (adapterInfo.vendor || "Недоступно"));
    report.add("Название: " + (adapterInfo.device || "Недоступно"));

    checkStopped();

    const hasFP16 = adapter.features.has("shader-f16");

    check(
      "FP16",
      hasFP16,
      hasFP16 ? "Поддерживается" : "Не поддерживается"
    );

    const maxBufferSize = adapter.limits.maxBufferSize;

    check(
      "GPU limits",
      maxBufferSize >= 131072 * 4,
      "maxBufferSize: " + maxBufferSize
    );

    checkStopped();

    device = await adapter.requestDevice();
    activeDevice = device;

    check("Создание GPU-устройства", !!device);

    checkStopped();

    const shaderModule = device.createShaderModule({
      code: SHADER
    });

    const compilation = await shaderModule.getCompilationInfo();

    const shaderErrors = compilation.messages.filter(
      item => item.type === "error"
    );

    check(
      "Компиляция WGSL",
      shaderErrors.length === 0,
      shaderErrors.length
        ? shaderErrors.map(item => item.message).join("; ")
        : "Ошибок нет"
    );

    if (shaderErrors.length) {
      throw new Error("Ошибка компиляции шейдера.");
    }

    checkStopped();

    const pipeline = await device.createComputePipelineAsync({
      layout: "auto",
      compute: {
        module: shaderModule,
        entryPoint: "main"
      }
    });

    check("Compute Pipeline", !!pipeline);

    checkStopped();

    // ======================================
    // PERFORMANCE TESTS
    // ======================================

    for (const size of CONFIG.TEST_SIZES) {
      checkStopped();

      report.add("");
      report.add(`--- НАГРУЗКА ${size} ЭЛЕМЕНТОВ ---`);

      const times = [];
      let levelSuccess = true;
      let levelErrors = 0;

      for (let repetition = 0;
           repetition < CONFIG.REPETITIONS;
           repetition++) {

        checkStopped();

        const result = await runWorkload(
          device,
          pipeline,
          size
        );

        times.push(result.elapsed);
        levelErrors += result.errors;

        if (!result.success) {
          levelSuccess = false;
        }

        report.add(
          `Повтор ${repetition + 1}: ` +
          `${result.elapsed.toFixed(2)} мс; ` +
          `ошибок: ${result.errors}`
        );

        await sleep(CONFIG.PAUSE_BETWEEN_TESTS_MS);
      }

      const average =
        times.reduce((sum, value) => sum + value, 0) / times.length;

      const best = Math.min(...times);
      const worst = Math.max(...times);

      check(
        `Производительность ${size}`,
        levelSuccess,
        `Среднее ${average.toFixed(2)} мс; ` +
        `лучшее ${best.toFixed(2)} мс; ` +
        `худшее ${worst.toFixed(2)} мс; ` +
        `ошибок: ${levelErrors}`
      );

      if (levelSuccess) {
        successfulLevels.push(size);
      }
    }

    // ======================================
    // STABILITY TEST
    // ======================================

    report.add("");
    report.add("--- ПРОВЕРКА СТАБИЛЬНОСТИ ---");

    const stabilityStart = performance.now();

    let iterations = 0;
    let stabilityErrors = 0;
    const stabilityTimes = [];

    while (
      performance.now() - stabilityStart <
        CONFIG.STABILITY_DURATION_MS &&
      iterations < CONFIG.MAX_STABILITY_ITERATIONS
    ) {
      checkStopped();

      const result = await runWorkload(
        device,
        pipeline,
        16384
      );

      iterations++;
      stabilityTimes.push(result.elapsed);

      if (!result.success) {
        stabilityErrors += result.errors || 1;
      }

      if (iterations % 10 === 0) {
        report.add("Выполнено итераций: " + iterations);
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
      "Среднее время итерации: " +
      stabilityAverage.toFixed(2) + " мс"
    );

    checkStopped();

    check(
      "GPU-устройство",
      device === activeDevice,
      "Сеанс завершён"
    );

  } catch (error) {
    testFailed = true;

    report.add("");
    report.add("ОШИБКА: " + (error.message || String(error)));

    if (stopRequested) {
      report.add("Тест остановлен пользователем.");
    }

  } finally {
    if (device) {
      try {
        device.destroy();
      } catch {}
    }

    activeDevice = null;
    testRunning = false;
  }

  // ========================================
  // FINAL REPORT
  // ========================================

  const totalTime = performance.now() - startedAt;

  report.add("");
  report.add("========== ИТОГ ==========");

  report.add(`Успешно: ${successCount}/${totalCount}`);

  report.add(
    `Проверенные уровни: ${successfulLevels.length}/` +
    CONFIG.TEST_SIZES.length
  );

  report.add("Общее время: " + totalTime.toFixed(2) + " мс");
  report.add("Модель ИИ не запускалась.");

  return {
    success:
      !testFailed &&
      !stopRequested &&
      successCount === totalCount &&
      successfulLevels.length === CONFIG.TEST_SIZES.length,

    available: !!navigator.gpu,

    gpu: adapterInfo.device || "Название недоступно",
    vendor: adapterInfo.vendor || "Неизвестен",

    message: report.getText()
  };
}
