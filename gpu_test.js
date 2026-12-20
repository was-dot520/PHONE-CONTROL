
const GPU_TEST_VERSION = "3.1";

const CONFIG = {
  WORKGROUP_SIZE: 64,
  TEST_SIZES: [1024, 16384, 65536, 131072],
  REPETITIONS: 5,
  STABILITY_DURATION_MS: 5000,
  MAX_STABILITY_ITERATIONS: 100,
  PAUSE_BETWEEN_TESTS_MS: 30,
  FLOAT_TOLERANCE: 0.0001
};

let activeDevice = null;
let stopRequested = false;
let testRunning = false;

const shaderCode = `
struct Params {
  count: u32,
};

@group(0) @binding(0)
var<storage, read> inputA: array<f32>;

@group(0) @binding(1)
var<storage, read> inputB: array<f32>;

@group(0) @binding(2)
var<storage, read_write> output: array<f32>;

@group(0) @binding(3)
var<uniform> params: Params;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  let i = id.x;

  if (i >= params.count) {
    return;
  }

  let a = inputA[i];
  let b = inputB[i];

  output[i] = (a + b) * 2.0 - (a - b);
}
`;

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function log(message) {
  if (typeof message === "string") {
    console.log("[GPU TEST]", message);
  }
}

function createData(size) {
  const a = new Float32Array(size);
  const b = new Float32Array(size);
  const expected = new Float32Array(size);

  for (let i = 0; i < size; i++) {
    a[i] = (i % 100) * 0.25;
    b[i] = (i % 50) * 0.5;

    expected[i] = (a[i] + b[i]) * 2 - (a[i] - b[i]);
  }

  return { a, b, expected };
}

function validateResults(actual, expected) {
  if (actual.length !== expected.length) {
    return false;
  }

  for (let i = 0; i < actual.length; i++) {
    if (!Number.isFinite(actual[i])) {
      return false;
    }

    if (
      Math.abs(actual[i] - expected[i]) >
      CONFIG.FLOAT_TOLERANCE
    ) {
      return false;
    }
  }

  return true;
}

async function runCompute(device, pipeline, size) {
  const { a, b, expected } = createData(size);

  const inputA = device.createBuffer({
    size: a.byteLength,
    usage:
      GPUBufferUsage.STORAGE |
      GPUBufferUsage.COPY_DST
  });

  const inputB = device.createBuffer({
    size: b.byteLength,
    usage:
      GPUBufferUsage.STORAGE |
      GPUBufferUsage.COPY_DST
  });

  const output = device.createBuffer({
    size: expected.byteLength,
    usage:
      GPUBufferUsage.STORAGE |
      GPUBufferUsage.COPY_SRC
  });

  const readback = device.createBuffer({
    size: expected.byteLength,
    usage:
      GPUBufferUsage.COPY_DST |
      GPUBufferUsage.MAP_READ
  });

  const params = device.createBuffer({
    size: 16,
    usage:
      GPUBufferUsage.UNIFORM |
      GPUBufferUsage.COPY_DST
  });

  try {
    device.queue.writeBuffer(inputA, 0, a);
    device.queue.writeBuffer(inputB, 0, b);
    device.queue.writeBuffer(
      params,
      0,
      new Uint32Array([size, 0, 0, 0])
    );

    const bindGroup = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        {
          binding: 0,
          resource: { buffer: inputA }
        },
        {
          binding: 1,
          resource: { buffer: inputB }
        },
        {
          binding: 2,
          resource: { buffer: output }
        },
        {
          binding: 3,
          resource: { buffer: params }
        }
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
      output,
      0,
      readback,
      0,
      expected.byteLength
    );

    device.queue.submit([encoder.finish()]);

    const start = performance.now();

    await device.queue.onSubmittedWorkDone();

    const elapsed = performance.now() - start;

    await readback.mapAsync(GPUMapMode.READ);

    const mapped = readback.getMappedRange();
    const actual = new Float32Array(mapped.slice(0));

    readback.unmap();

    const valid = validateResults(actual, expected);

    return {
      success: valid,
      elapsed,
      size
    };

  } finally {
    inputA.destroy();
    inputB.destroy();
    output.destroy();
    readback.destroy();
    params.destroy();
  }
}

export function stopTest() {
  if (!testRunning) {
    return {
      success: false,
      message: "GPU TEST сейчас не запущен."
    };
  }

  stopRequested = true;

  log("Получена команда остановки.");

  return {
    success: true,
    message: "Остановка запрошена. Текущая GPU-операция может завершиться перед остановкой."
  };
}

export default async function testGPU() {
  if (testRunning) {
    return {
      success: false,
      message: "GPU TEST уже выполняется."
    };
  }

  testRunning = true;
  stopRequested = false;

  // Важно: объявлено вне try, поэтому доступно всему тесту.
  const successfulLevels = [];
  const errors = [];
  const timings = [];

  let device = null;
  let testFailed = false;
  let stabilityIterations = 0;

  const startedAt = performance.now();

  try {
    log("GPU TEST " + GPU_TEST_VERSION);

    if (!navigator.gpu) {
      throw new Error("WebGPU API недоступен.");
    }

    const adapter = await navigator.gpu.requestAdapter();

    if (!adapter) {
      throw new Error("GPU-адаптер не найден.");
    }

    log("GPU-адаптер обнаружен.");

    const adapterInfo = adapter.info || {};

    const info = {
      vendor: adapterInfo.vendor || "Неизвестно",
      architecture: adapterInfo.architecture || "Неизвестно",
      device: adapterInfo.device || "Неизвестно"
    };

    log("Производитель: " + info.vendor);

    device = await adapter.requestDevice();
    activeDevice = device;

    device.lost.then(reason => {
      log("GPU device потерян: " + (reason.message || "неизвестная причина"));
    });

    const shader = device.createShaderModule({
      code: shaderCode
    });

    const compilation = await shader.getCompilationInfo();

    const shaderErrors = compilation.messages.filter(
      item => item.type === "error"
    );

    if (shaderErrors.length > 0) {
      throw new Error(
        "Ошибка WGSL: " +
        shaderErrors.map(item => item.message).join("; ")
      );
    }

    const pipeline = await device.createComputePipelineAsync({
      layout: "auto",
      compute: {
        module: shader,
        entryPoint: "main"
      }
    });

    log("Compute Pipeline создан.");

    // Основные тесты
    for (const size of CONFIG.TEST_SIZES) {
      if (stopRequested) break;

      let successfulRuns = 0;
      const levelTimes = [];

      log("Размер массива: " + size);

      for (
        let repetition = 0;
        repetition < CONFIG.REPETITIONS;
        repetition++
      ) {
        if (stopRequested) break;

        const result = await runCompute(
          device,
          pipeline,
          size
        );

        if (!result.success) {
          throw new Error(
            "Неверные результаты вычислений для размера " + size
          );
        }

        successfulRuns++;
        levelTimes.push(result.elapsed);
        timings.push(result.elapsed);

        await sleep(CONFIG.PAUSE_BETWEEN_TESTS_MS);
      }

      if (successfulRuns === CONFIG.REPETITIONS) {
        successfulLevels.push({
          size,
          successfulRuns,
          average:
            levelTimes.reduce((sum, value) => sum + value, 0) /
            levelTimes.length,
          best: Math.min(...levelTimes),
          worst: Math.max(...levelTimes)
        });

        log("✓ Уровень " + size + " пройден.");
      } else if (!stopRequested) {
        throw new Error("Не все повторения завершились.");
      }
    }

    // Проверка стабильности
    if (!stopRequested) {
      log("Начинаю проверку стабильности.");

      const stabilityStart = performance.now();

      while (
        !stopRequested &&
        performance.now() - stabilityStart <
          CONFIG.STABILITY_DURATION_MS &&
        stabilityIterations <
          CONFIG.MAX_STABILITY_ITERATIONS
      ) {
        const result = await runCompute(
          device,
          pipeline,
          16384
        );

        if (!result.success) {
          throw new Error(
            "Ошибка вычислений во время проверки стабильности."
          );
        }

        stabilityIterations++;
        timings.push(result.elapsed);
      }

      log(
        "Проверка стабильности: " +
        stabilityIterations +
        " итераций."
      );
    }

  } catch (error) {
    testFailed = true;

    const message =
      error && error.message
        ? error.message
        : String(error);

    errors.push(message);
    log("ОШИБКА: " + message);

  } finally {
    if (device) {
      try {
        device.destroy();
      } catch (error) {
        log("Не удалось корректно закрыть GPU device.");
      }
    }

    activeDevice = null;
    testRunning = false;
  }

  const totalTime = performance.now() - startedAt;

  const averageTime = timings.length
    ? timings.reduce((sum, value) => sum + value, 0) /
      timings.length
    : 0;

  const allLevelsPassed =
    successfulLevels.length === CONFIG.TEST_SIZES.length;

  const success =
    !testFailed &&
    !stopRequested &&
    allLevelsPassed &&
    stabilityIterations > 0;

  const report = {
    version: GPU_TEST_VERSION,
    success,
    stopped: stopRequested,
    levelsPassed: successfulLevels.length,
    levelsTotal: CONFIG.TEST_SIZES.length,
    successfulLevels,
    stabilityIterations,
    averageGpuTimeMs: Number(averageTime.toFixed(2)),
    totalTimeMs: Number(totalTime.toFixed(2)),
    errors
  };

  log("================================");
  log("GPU TEST " + GPU_TEST_VERSION + " ЗАВЕРШЁН");
  log("Пройдено уровней: " + report.levelsPassed + "/" + report.levelsTotal);
  log("Итераций стабильности: " + report.stabilityIterations);
  log("Среднее время: " + report.averageGpuTimeMs + " ms");
  log("Общее время: " + report.totalTimeMs + " ms");

  if (success) {
    log("✓ ВСЕ ПРОВЕРКИ ПРОЙДЕНЫ.");
  } else if (stopRequested) {
    log("ТЕСТ ОСТАНОВЛЕН.");
  } else {
    log("❌ ТЕСТ НЕ ПРОЙДЕН.");
  }

  log("================================");

  return {
    ...report,
    message: success
      ? "GPU TEST 3.1: все проверки пройдены."
      : stopRequested
        ? "GPU TEST 3.1 остановлен."
        : "GPU TEST 3.1 завершился с ошибками."
  };
}
