
import {
  pipeline,
  env,
  InterruptableStoppingCriteria
} from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";

// ========================================
// PHONE CONTROL — AI MODULE 1.2.0
// ========================================

export const AI_MODULE_VERSION = "1.2.0";
export const AI_DIAGNOSTICS_VERSION = "1.2.0";

env.allowLocalModels = false;
env.allowRemoteModels = true;

const MODEL_ID = "onnx-community/SmolLM2-135M-Instruct-ONNX-MHA";

const DEVICE = "webgpu";
const DTYPE = "q4f16";

const MAX_NEW_TOKENS = 96;

// Загрузка пока намеренно заблокирована.
const ALLOW_MODEL_LOAD = false;

let generator = null;
let loading = false;
let generating = false;
let progressCallback = null;

const stoppingCriteria = new InterruptableStoppingCriteria();

// ========================================
// PROGRESS
// ========================================

export function setProgressCallback(callback) {
  progressCallback =
    typeof callback === "function" ? callback : null;
}

function reportProgress(data) {
  if (typeof progressCallback !== "function") return;

  try {
    progressCallback(data);
  } catch (error) {
    // Ошибка интерфейса не должна ломать AI.
  }
}

// ========================================
// STATE
// ========================================

function getState() {
  return {
    modelLoaded: generator !== null,
    loading,
    generating,
    modelLoadingAllowed: ALLOW_MODEL_LOAD,
    tokenizerAvailable: Boolean(
      generator && generator.tokenizer
    )
  };
}

export function isModelLoaded() {
  return generator !== null;
}

// ========================================
// WEBGPU
// ========================================

export async function checkRuntime() {
  const checks = [];

  const browserAvailable =
    typeof navigator !== "undefined";

  checks.push({
    name: "Browser environment",
    success: browserAvailable
  });

  const webgpuAvailable =
    browserAvailable &&
    typeof navigator.gpu !== "undefined";

  checks.push({
    name: "WebGPU API",
    success: webgpuAvailable
  });

  let adapterAvailable = false;

  if (webgpuAvailable) {
    try {
      const adapter = await navigator.gpu.requestAdapter();
      adapterAvailable = adapter !== null;
    } catch (error) {
      adapterAvailable = false;
    }
  }

  checks.push({
    name: "WebGPU adapter",
    success: adapterAvailable
  });

  return {
    success: checks.every(item => item.success),
    checks,
    device: DEVICE,
    dtype: DTYPE
  };
}

// ========================================
// MODEL FILE CHECK
// ========================================

export async function checkModelFiles() {
  const files = [
    "config.json",
    "tokenizer.json",
    "tokenizer_config.json"
  ];

  const baseURL =
    "https://huggingface.co/" +
    MODEL_ID +
    "/resolve/main/";

  const checks = await Promise.all(
    files.map(async (file) => {
      try {
        if (typeof fetch !== "function") {
          throw new Error("Fetch API недоступен.");
        }

        const controller =
          typeof AbortController !== "undefined"
            ? new AbortController()
            : null;

        const timeout = controller
          ? setTimeout(() => controller.abort(), 10000)
          : null;

        try {
          const response = await fetch(
            baseURL + file,
            {
              method: "HEAD",
              cache: "no-store",
              signal: controller?.signal
            }
          );

          return {
            name: "Model file: " + file,
            success: response.ok,
            details: "HTTP " + response.status
          };
        } finally {
          if (timeout !== null) {
            clearTimeout(timeout);
          }
        }
      } catch (error) {
        return {
          name: "Model file: " + file,
          success: false,
          details: String(error?.message || error)
        };
      }
    })
  );

  const passed = checks.filter(
    item => item.success
  ).length;

  return {
    success: passed === files.length,
    modelId: MODEL_ID,
    checks,
    total: checks.length,
    passed,
    failed: checks.length - passed,
    note:
      "Проверена доступность файлов через HEAD-запросы. " +
      "Содержимое файлов и веса модели не скачивались."
  };
}

// ========================================
// DIAGNOSTIC HELPERS
// ========================================

function createCheck(name, success, details = "") {
  return {
    name,
    success: Boolean(success),
    details
  };
}

// ========================================
// BASIC DIAGNOSTICS
// ========================================

export function checkModel() {
  const checks = [];

  checks.push(createCheck(
    "Transformers.js pipeline",
    typeof pipeline === "function"
  ));

  checks.push(createCheck(
    "Remote models enabled",
    env.allowRemoteModels === true
  ));

  checks.push(createCheck(
    "Local models disabled",
    env.allowLocalModels === false
  ));

  checks.push(createCheck(
    "Progress callback",
    typeof setProgressCallback === "function"
  ));

  checks.push(createCheck(
    "Model loading function",
    typeof loadModel === "function"
  ));

  checks.push(createCheck(
    "Generation function",
    typeof askAI === "function"
  ));

  checks.push(createCheck(
    "Stop function",
    typeof stopGeneration === "function"
  ));

  checks.push(createCheck(
    "Unload function",
    typeof unloadModel === "function"
  ));

  checks.push(createCheck(
    "Model state function",
    typeof isModelLoaded === "function"
  ));

  checks.push(createCheck(
    "Model configuration",
    typeof MODEL_ID === "string" &&
    MODEL_ID.length > 0 &&
    DEVICE === "webgpu" &&
    DTYPE === "q4f16"
  ));

  checks.push(createCheck(
    "Loading protection",
    ALLOW_MODEL_LOAD === false
  ));

  checks.push(createCheck(
    "StoppingCriteria instance",
    stoppingCriteria instanceof InterruptableStoppingCriteria
  ));

  checks.push(createCheck(
    "StoppingCriteria reset",
    typeof stoppingCriteria.reset === "function"
  ));

  checks.push(createCheck(
    "StoppingCriteria interrupt",
    typeof stoppingCriteria.interrupt === "function"
  ));

  checks.push(createCheck(
    "Model files check function",
    typeof checkModelFiles === "function"
  ));

  checks.push(createCheck(
    "State consistency",
    !(loading && generator !== null) &&
    !(generating && generator === null)
  ));

  const passed = checks.filter(
    item => item.success
  ).length;

  return {
    success: passed === checks.length,
    version: AI_DIAGNOSTICS_VERSION,
    message:
      "AI diagnostics: " +
      passed + "/" + checks.length,
    checks,
    state: getState(),
    modelId: MODEL_ID,
    device: DEVICE,
    dtype: DTYPE
  };
}

// ========================================
// FULL SAFE DIAGNOSTICS
// ========================================

export async function runDiagnostics() {
  const checks = [];
  const basic = checkModel();

  checks.push(...basic.checks);

  let filesResult;

  try {
    filesResult = await checkModelFiles();
    checks.push(...filesResult.checks);
  } catch (error) {
    filesResult = {
      success: false,
      checks: [],
      total: 0,
      passed: 0,
      failed: 0,
      note: String(error?.message || error)
    };

    checks.push(createCheck(
      "Model files check",
      false,
      filesResult.note
    ));
  }

  let loadBlocked = false;

  try {
    await loadModel();
  } catch (error) {
    loadBlocked =
      String(error?.message || error)
        .toLowerCase()
        .includes("заблокирована");
  }

  checks.push(createCheck(
    "Model loading protection",
    loadBlocked
  ));

  let generationBlocked = false;

  if (!generator) {
    try {
      await askAI("Тест");
    } catch (error) {
      generationBlocked =
        String(error?.message || error)
          .includes("Сначала загрузи ИИ");
    }
  }

  checks.push(createCheck(
    "Generation without model protection",
    generationBlocked
  ));

  let stopWorks = false;

  try {
    stopGeneration();
    stopWorks = true;
  } catch (error) {
    stopWorks = false;
  }

  checks.push(createCheck(
    "Safe stop command",
    stopWorks
  ));

  let unloadWorks = false;

  if (!generator && !loading && !generating) {
    try {
      unloadWorks = await unloadModel() === true;
    } catch (error) {
      unloadWorks = false;
    }
  }

  checks.push(createCheck(
    "Safe unload",
    unloadWorks
  ));

  const state = getState();

  checks.push(createCheck(
    "Final state",
    state.modelLoaded === false &&
    state.loading === false &&
    state.generating === false
  ));

  const passed = checks.filter(
    item => item.success
  ).length;

  const failed = checks.length - passed;

  return {
    success: failed === 0,
    version: AI_DIAGNOSTICS_VERSION,
    total: checks.length,
    passed,
    failed,
    checks,
    state,

    configuration: {
      modelId: MODEL_ID,
      device: DEVICE,
      dtype: DTYPE,
      maxNewTokens: MAX_NEW_TOKENS,
      modelLoadingAllowed: ALLOW_MODEL_LOAD
    },

    modelFiles: filesResult,

    tokenizer: {
      configured: true,
      available: Boolean(
        generator && generator.tokenizer
      ),
      tested: false,
      reason:
        "Доступность файлов токенизатора проверяется отдельно. " +
        "Реальная работа токенизатора проверяется после загрузки модели."
    },

    limitations: [
      "Реальная загрузка модели не выполнялась.",
      "Генерация текста не запускалась.",
      "Токенизатор не проверялся на реальной модели.",
      "Фактическое использование GPU моделью не проверялось.",
      "HEAD-запросы не проверяют содержимое файлов и веса модели."
    ],

    report:
      "AI DIAGNOSTICS " +
      AI_DIAGNOSTICS_VERSION +
      "\nРезультат: " + passed + "/" + checks.length +
      "\nОшибок: " + failed +
      "\nФайлы модели: " +
      filesResult.passed + "/" + filesResult.total
  };
}

// ========================================
// MODEL LOADING
// ========================================

export async function loadModel() {
  if (!ALLOW_MODEL_LOAD) {
    throw new Error(
      "Загрузка временно заблокирована. Ожидается подготовка модели."
    );
  }

  if (generator) return true;

  if (loading) {
    throw new Error("Модель уже загружается.");
  }

  loading = true;
  let loadedGenerator = null;

  try {
    reportProgress({
      status: "Проверка WebGPU...",
      progress: 0
    });

    const runtime = await checkRuntime();

    if (!runtime.success) {
      throw new Error(
        "WebGPU недоступен. Проверь поддержку браузера и устройства."
      );
    }

    reportProgress({
      status: "Проверка файлов модели...",
      progress: 2
    });

    const files = await checkModelFiles();

    if (!files.success) {
      throw new Error(
        "Не все необходимые файлы модели доступны."
      );
    }

    reportProgress({
      status: "Подготовка нейросети...",
      progress: 5
    });

    loadedGenerator = await pipeline(
      "text-generation",
      MODEL_ID,
      {
        device: DEVICE,
        dtype: DTYPE,

        progress_callback: (data) => {
          if (typeof data.progress === "number") {
            reportProgress({
              status: data.status || "Загрузка файлов",
              progress: Math.max(
                0,
                Math.min(100, Math.round(data.progress))
              )
            });
          } else {
            reportProgress({
              status: data.status || "Подготовка модели",
              progress: null
            });
          }
        }
      }
    );

    if (!loadedGenerator) {
      throw new Error(
        "Transformers.js не вернул готовую модель."
      );
    }

    reportProgress({
      status: "Проверка токенизатора...",
      progress: 98
    });

    if (!loadedGenerator.tokenizer) {
      throw new Error(
        "Модель загружена, но токенизатор не обнаружен."
      );
    }

    generator = loadedGenerator;
    loadedGenerator = null;

    reportProgress({
      status: "ИИ готов!",
      progress: 100
    });

    return true;

  } catch (error) {
    if (
      loadedGenerator &&
      typeof loadedGenerator.dispose === "function"
    ) {
      try {
        await loadedGenerator.dispose();
      } catch (disposeError) {
        // Не заменяем первоначальную ошибку.
      }
    }

    generator = null;

    reportProgress({
      status: "Ошибка загрузки: " +
        String(error?.message || error),
      progress: 0
    });

    throw error;

  } finally {
    loading = false;
  }
}

// ========================================
// GENERATION
// ========================================

export async function askAI(message) {
  if (!generator) {
    throw new Error("Сначала загрузи ИИ.");
  }

  if (generating) {
    throw new Error("ИИ уже формирует ответ.");
  }

  if (
    typeof message !== "string" ||
    !message.trim()
  ) {
    throw new Error("Сообщение пустое.");
  }

  generating = true;
  stoppingCriteria.reset();

  try {
    const messages = [
      {
        role: "system",
        content:
          "Ты ИИ-помощник PHONE CONTROL. " +
          "Отвечай на русском языке. " +
          "Будь дружелюбным, спокойным и полезным. " +
          "Отвечай по существу. " +
          "Не повторяй одно и то же. " +
          "Если не знаешь ответ, честно скажи об этом."
      },
      {
        role: "user",
        content: message.trim()
      }
    ];

    const result = await generator(messages, {
      max_new_tokens: MAX_NEW_TOKENS,
      do_sample: false,
      repetition_penalty: 1.2,
      no_repeat_ngram_size: 3,
      stopping_criteria: [stoppingCriteria]
    });

    const generated = result?.[0]?.generated_text;

    let answer = "";

    if (Array.isArray(generated)) {
      answer = generated.at(-1)?.content || "";
    } else if (typeof generated === "string") {
      answer = generated;
    }

    answer = String(answer).trim();

    if (!answer) {
      return "Не удалось сформировать ответ. Попробуй ещё раз.";
    }

    return answer;

  } finally {
    generating = false;
  }
}

// ========================================
// STOP GENERATION
// ========================================

export function stopGeneration() {
  if (!generating) {
    return false;
  }

  stoppingCriteria.interrupt();
  return true;
}

// ========================================
// UNLOAD MODEL
// ========================================

export async function unloadModel() {
  if (loading || generating) {
    throw new Error(
      "Дождись завершения текущей операции."
    );
  }

  if (!generator) {
    return true;
  }

  const model = generator;
  generator = null;

  if (typeof model.dispose === "function") {
    await model.dispose();
  }

  reportProgress({
    status: "Модель выгружена.",
    progress: 0
  });

  return true;
}
