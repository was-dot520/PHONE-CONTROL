
export const GPU_TEST_VERSION = "4.5.1";

const WORKGROUP_SIZE = 64;
const TEST_SIZES = [1024, 16384, 65536];
const REPETITIONS = 3;
const FLOAT_TOLERANCE = 0.003;

let testRunning = false;
let stopRequested = false;
let activeDevice = null;

const SHADER = `
struct Data {
    values: array<f32>,
};

@group(0) @binding(0)
var<storage, read> inputData: Data;

@group(0) @binding(1)
var<storage, read_write> outputData: Data;

fn mathValue(x: f32) -> f32 {
    let a = sin(x) * cos(x * 0.7);
    let b = sqrt(x + 1.0) * 0.1;
    let c = log(x + 1.0) * 0.05;
    return a + b + c;
}

fn parallelValue(x: f32) -> f32 {
    let a = sin(x) * cos(x * 0.7);
    let b = sqrt(x + 1.0) * 0.1;
    let c = log(x + 1.0) * 0.05;
    let d = sin(x * 1.1) * 0.03;
    let e = cos(x * 0.3) * 0.04;
    let f = sqrt(x + 2.0) * 0.02;
    let g = log(x + 2.0) * 0.01;
    let h = sin(x * 0.5) * cos(x * 0.2) * 0.02;

    return (((a + b) + (c + d)) + (e + f)) + (g + h);
}

@compute @workgroup_size(64)
fn mathMain(@builtin(global_invocation_id) id: vec3<u32>) {
    let i = id.x;

    if (i >= arrayLength(&inputData.values)) {
        return;
    }

    outputData.values[i] = mathValue(inputData.values[i]);
}

@compute @workgroup_size(64)
fn parallelMain(@builtin(global_invocation_id) id: vec3<u32>) {
    let i = id.x;

    if (i >= arrayLength(&inputData.values)) {
        return;
    }

    outputData.values[i] = parallelValue(inputData.values[i]);
}
`;

function cpuMathValue(x) {
    const a = Math.sin(x) * Math.cos(x * 0.7);
    const b = Math.sqrt(x + 1) * 0.1;
    const c = Math.log(x + 1) * 0.05;

    return a + b + c;
}

function cpuParallelValue(x) {
    const a = Math.sin(x) * Math.cos(x * 0.7);
    const b = Math.sqrt(x + 1) * 0.1;
    const c = Math.log(x + 1) * 0.05;
    const d = Math.sin(x * 1.1) * 0.03;
    const e = Math.cos(x * 0.3) * 0.04;
    const f = Math.sqrt(x + 2) * 0.02;
    const g = Math.log(x + 2) * 0.01;
    const h = Math.sin(x * 0.5) * Math.cos(x * 0.2) * 0.02;

    return (((a + b) + (c + d)) + (e + f)) + (g + h);
}

export function stopTest() {
    if (!testRunning) return false;

    stopRequested = true;
    return true;
}

export async function testGPU(log = () => {}) {
    if (testRunning) {
        return {
            success: false,
            report: "GPU TEST 4.5.1 уже выполняется.",
            levels: [],
            stopped: false
        };
    }

    testRunning = true;
    stopRequested = false;

    const startedAt = performance.now();
    const levels = [];

    let device = null;
    let testFailed = false;
    let errorMessage = null;

    const writeLog = message => {
        try {
            log(message);
        } catch (_) {}
    };

    const stages = [
        {
            name: "СЛОЖНАЯ МАТЕМАТИКА",
            entryPoint: "mathMain",
            calculate: cpuMathValue
        },
        {
            name: "ПАРАЛЛЕЛЬНАЯ ОБРАБОТКА",
            entryPoint: "parallelMain",
            calculate: cpuParallelValue
        }
    ];

    try {
        writeLog("GPU TEST " + GPU_TEST_VERSION);
        writeLog("Проверка WebGPU...");

        if (!navigator.gpu) {
            throw new Error("WebGPU недоступен.");
        }

        const adapter = await navigator.gpu.requestAdapter();

        if (stopRequested) {
            throw new Error("Тест остановлен.");
        }

        if (!adapter) {
            throw new Error("GPU-адаптер не найден.");
        }

        device = await adapter.requestDevice();
        activeDevice = device;

        device.lost.then(info => {
            if (testRunning && !stopRequested) {
                testFailed = true;
                errorMessage = "GPU-устройство потеряно: " + info.message;
            }
        });

        writeLog("✓ GPU-устройство подключено.");

        const shaderModule = device.createShaderModule({
            code: SHADER
        });

        const pipelines = {};

        for (const stage of stages) {
            if (stopRequested) break;

            pipelines[stage.entryPoint] =
                device.createComputePipeline({
                    layout: "auto",
                    compute: {
                        module: shaderModule,
                        entryPoint: stage.entryPoint
                    }
                });
        }

        if (stopRequested) {
            throw new Error("Тест остановлен.");
        }

        writeLog("✓ Два вычислительных конвейера созданы.");

        for (const stage of stages) {
            if (stopRequested || testFailed) break;

            const pipeline = pipelines[stage.entryPoint];

            writeLog("");
            writeLog("ЭТАП: " + stage.name);

            for (const size of TEST_SIZES) {
                if (stopRequested || testFailed) break;

                const byteSize = size * 4;
                const input = new Float32Array(size);

                for (let i = 0; i < size; i++) {
                    input[i] = i * 0.001 + 0.5;
                }

                const inputBuffer = device.createBuffer({
                    size: byteSize,
                    usage:
                        GPUBufferUsage.STORAGE |
                        GPUBufferUsage.COPY_DST
                });

                const outputBuffer = device.createBuffer({
                    size: byteSize,
                    usage:
                        GPUBufferUsage.STORAGE |
                        GPUBufferUsage.COPY_SRC
                });

                const readBuffer = device.createBuffer({
                    size: byteSize,
                    usage:
                        GPUBufferUsage.COPY_DST |
                        GPUBufferUsage.MAP_READ
                });

                try {
                    device.queue.writeBuffer(
                        inputBuffer,
                        0,
                        input
                    );

                    const bindGroup = device.createBindGroup({
                        layout: pipeline.getBindGroupLayout(0),
                        entries: [
                            {
                                binding: 0,
                                resource: { buffer: inputBuffer }
                            },
                            {
                                binding: 1,
                                resource: { buffer: outputBuffer }
                            }
                        ]
                    });

                    let totalComputeTime = 0;
                    let maxError = 0;
                    let valid = true;
                    let completedRuns = 0;

                    for (
                        let repetition = 0;
                        repetition < REPETITIONS;
                        repetition++
                    ) {
                        if (stopRequested || testFailed) break;

                        const encoder = device.createCommandEncoder();
                        const pass = encoder.beginComputePass();

                        pass.setPipeline(pipeline);
                        pass.setBindGroup(0, bindGroup);

                        pass.dispatchWorkgroups(
                            Math.ceil(size / WORKGROUP_SIZE)
                        );

                        pass.end();

                        encoder.copyBufferToBuffer(
                            outputBuffer,
                            0,
                            readBuffer,
                            0,
                            byteSize
                        );

                        const commands = encoder.finish();
                        const computeStarted = performance.now();

                        device.queue.submit([commands]);

                        await device.queue.onSubmittedWorkDone();

                        totalComputeTime +=
                            performance.now() - computeStarted;

                        if (stopRequested || testFailed) break;

                        await readBuffer.mapAsync(GPUMapMode.READ);

                        const result = new Float32Array(
                            readBuffer.getMappedRange().slice(0)
                        );

                        readBuffer.unmap();
                        completedRuns++;

                        for (let i = 0; i < size; i++) {
                            const expected = stage.calculate(input[i]);
                            const actual = result[i];

                            if (
                                !Number.isFinite(actual) ||
                                !Number.isFinite(expected)
                            ) {
                                valid = false;
                                break;
                            }

                            const error = Math.abs(actual - expected);

                            maxError = Math.max(maxError, error);

                            if (error > FLOAT_TOLERANCE) {
                                valid = false;
                                break;
                            }
                        }

                        if (!valid) break;
                    }

                    const averageTime = completedRuns > 0
                        ? totalComputeTime / completedRuns
                        : 0;

                    const levelSuccess =
                        valid &&
                        !stopRequested &&
                        !testFailed &&
                        completedRuns === REPETITIONS;

                    levels.push({
                        stage: stage.name,
                        size,
                        success: levelSuccess,
                        averageTime,
                        maxError,
                        completedRuns
                    });

                    writeLog(
                        (levelSuccess ? "✓ " : "✗ ") +
                        size +
                        " элементов | Среднее: " +
                        averageTime.toFixed(2) +
                        " ms | Ошибка: " +
                        maxError.toFixed(6) +
                        " | Повторы: " +
                        completedRuns +
                        "/" +
                        REPETITIONS
                    );

                    if (!valid) {
                        testFailed = true;
                        errorMessage = "Проверка точности не пройдена.";
                    }

                } finally {
                    inputBuffer.destroy();
                    outputBuffer.destroy();
                    readBuffer.destroy();
                }
            }
        }

    } catch (error) {
        if (stopRequested) {
            writeLog("⚠️ Получен запрос остановки.");
        } else {
            testFailed = true;
            errorMessage = error?.message || String(error);
        }

    } finally {
        if (device) {
            device.destroy();
        }

        activeDevice = null;
    }

    const passed = levels.filter(level => level.success).length;

    const allPassed =
        !testFailed &&
        !stopRequested &&
        levels.length === 6 &&
        passed === 6;

    const totalTime = performance.now() - startedAt;

    const status = allPassed
        ? "✓ УСПЕШНО"
        : stopRequested
            ? "ОСТАНОВЛЕН"
            : "✗ НЕ ПРОЙДЕН";

    const report = [
        "================================",
        "GPU TEST " + GPU_TEST_VERSION + " — ИТОГОВЫЙ ОТЧЁТ",
        "Статус: " + status,
        "Пройдено проверок: " + passed + "/6",
        "",
        ...levels.map(level =>
            (level.success ? "✓ " : "✗ ") +
            level.stage +
            " | " +
            level.size +
            " элементов | " +
            level.averageTime.toFixed(2) +
            " ms | Ошибка: " +
            level.maxError.toFixed(6) +
            " | Повторы: " +
            level.completedRuns +
            "/" +
            REPETITIONS
        ),
        "",
        errorMessage ? "Ошибка: " + errorMessage : "",
        "Общее время: " + totalTime.toFixed(2) + " ms",
        "================================"
    ].filter(Boolean).join("\n");

    writeLog(report);

    testRunning = false;

    return {
        success: allPassed,
        report,
        levels,
        totalTime,
        stopped: stopRequested,
        error: errorMessage
    };
}

export default testGPU;
