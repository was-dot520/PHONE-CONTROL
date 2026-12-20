
const WORKGROUP_SIZE = 64;
const TEST_SIZES = [1024, 16384, 65536];
const REPETITIONS = 3;
const FLOAT_TOLERANCE = 0.003;

let testRunning = false;
let stopRequested = false;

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

    let x = inputData.values[i];
    outputData.values[i] = mathValue(x);
}

@compute @workgroup_size(64)
fn parallelMain(@builtin(global_invocation_id) id: vec3<u32>) {
    let i = id.x;

    if (i >= arrayLength(&inputData.values)) {
        return;
    }

    let x = inputData.values[i];
    outputData.values[i] = parallelValue(x);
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
            report: "GPU TEST 4.5 уже выполняется."
        };
    }

    testRunning = true;
    stopRequested = false;

    const startedAt = performance.now();
    const levels = [];
    let device = null;
    let testFailed = false;

    const writeLog = (message) => {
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
        writeLog("================================");
        writeLog("GPU TEST 4.5 — COMBINED");
        writeLog("Проверка WebGPU...");

        if (!navigator.gpu) {
            throw new Error("WebGPU недоступен.");
        }

        const adapter = await navigator.gpu.requestAdapter();

        if (!adapter) {
            throw new Error("GPU-адаптер не найден.");
        }

        device = await adapter.requestDevice();

        writeLog("✓ GPU-устройство подключено.");

        const shaderModule = device.createShaderModule({
            code: SHADER
        });

        const pipelines = {};

        for (const stage of stages) {
            pipelines[stage.entryPoint] =
                device.createComputePipeline({
                    layout: "auto",
                    compute: {
                        module: shaderModule,
                        entryPoint: stage.entryPoint
                    }
                });
        }

        writeLog("✓ Два вычислительных конвейера созданы.");
        writeLog("Начинаю тестирование...");

        for (const stage of stages) {
            if (stopRequested || testFailed) break;

            writeLog("");
            writeLog("ЭТАП: " + stage.name);

            const pipeline = pipelines[stage.entryPoint];

            for (const size of TEST_SIZES) {
                if (stopRequested || testFailed) break;

                writeLog(`Проверка ${size} элементов...`);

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
                                resource: {
                                    buffer: inputBuffer
                                }
                            },
                            {
                                binding: 1,
                                resource: {
                                    buffer: outputBuffer
                                }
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
                        if (stopRequested) break;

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

                        await readBuffer.mapAsync(
                            GPUMapMode.READ
                        );

                        const result = new Float32Array(
                            readBuffer.getMappedRange().slice(0)
                        );

                        readBuffer.unmap();
                        completedRuns++;

                        for (let i = 0; i < size; i++) {
                            const expected =
                                stage.calculate(input[i]);

                            const actual = result[i];

                            if (
                                !Number.isFinite(actual) ||
                                !Number.isFinite(expected)
                            ) {
                                valid = false;
                                break;
                            }

                            const error = Math.abs(
                                actual - expected
                            );

                            if (error > maxError) {
                                maxError = error;
                            }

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
                        `${levelSuccess ? "✓" : "✗"} ${size} элементов | ` +
                        `Среднее: ${averageTime.toFixed(2)} ms | ` +
                        `Макс. ошибка: ${maxError.toFixed(6)} | ` +
                        `Повторы: ${completedRuns}/${REPETITIONS}`
                    );

                    if (!valid) {
                        testFailed = true;
                        writeLog("✗ Проверка точности не пройдена.");
                    }

                } finally {
                    inputBuffer.destroy();
                    outputBuffer.destroy();
                    readBuffer.destroy();
                }
            }
        }

        const passed = levels.filter(x => x.success).length;

        const allPassed =
            !testFailed &&
            !stopRequested &&
            levels.length === stages.length * TEST_SIZES.length &&
            passed === stages.length * TEST_SIZES.length;

        const totalTime = performance.now() - startedAt;

        const report = [
            "================================",
            "GPU TEST 4.5 — ИТОГОВЫЙ ОТЧЁТ",
            `Статус: ${
                allPassed
                    ? "✓ УСПЕШНО"
                    : stopRequested
                        ? "ОСТАНОВЛЕН"
                        : "✗ НЕ ПРОЙДЕН"
            }`,
            `Пройдено проверок: ${passed}/6`,
            "",
            ...levels.map(level =>
                `${level.success ? "✓" : "✗"} ${level.stage} | ` +
                `${level.size} элементов | ` +
                `${level.averageTime.toFixed(2)} ms | ` +
                `Ошибка: ${level.maxError.toFixed(6)}`
            ),
            "",
            `Общее время: ${totalTime.toFixed(2)} ms`,
            "================================"
        ].join("\n");

        writeLog("");
        writeLog(report);

        return {
            success: allPassed,
            report,
            levels,
            totalTime,
            stopped: stopRequested
        };

    } catch (error) {
        testFailed = true;

        const report =
            "GPU TEST 4.5 — ОШИБКА\n" +
            (error?.message || String(error));

        writeLog(report);

        return {
            success: false,
            report,
            error: error?.message || String(error),
            levels
        };

    } finally {
        if (device) {
            device.destroy();
        }

        testRunning = false;
    }
}

export default testGPU;
