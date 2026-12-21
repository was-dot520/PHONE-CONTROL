
import {
  pipeline,
  env,
  InterruptableStoppingCriteria
} from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";

// ========================================
// PHONE CONTROL — AI DIAGNOSTICS 1.0
// ========================================

export const AI_DIAGNOSTICS_VERSION = "1.0.0";

env.allowLocalModels = false;
env.allowRemoteModels = true;

const MODEL_ID =
  "onnx-community/SmolLM2-135M-Instruct-ONNX-MHA";

const DEVICE = "webgpu";
const DTYPE = "q4f16";

// Загрузка модели строго заблокирована.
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
  if (typeof progressCallback === "function") {
    try {
      progressCallback(data);
    } catch (error) {
      // Ошибка интерфейсного обработчика
      // не должна ломать AI-модуль.
    }
  }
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

function getState() {
  return {
    modelLoaded: generator !== null,
    loading,
    generating,
    modelLoadingAllowed: ALLOW_MODEL_LOAD
  };
}

// ========================================
// BASIC DIAGNOSTICS
// ========================================

export function checkModel() {
  const checks = [];

  checks.push(createCheck(
    "Импорт Transformers.js",
    typeof pipeline === "function"
  ));

  checks.push(createCheck(
    "Конфигурация локальных моделей",
    env.allowLocalModels === false
  ));

  checks.push(createCheck(
    "Конфигурация удалённых моделей",
    env.allowRemoteModels === true
  ));

  checks.push(createCheck(
    "setProgressCallback",
    typeof setProgressCallback === "function"
  ));

  checks.push(createCheck(
    "loadModel",
    typeof loadModel === "function"
  ));

  checks.push(createCheck(
    "askAI",
    typeof askAI === "function"
  ));

  checks.push(createCheck(
    "stopGeneration",
    typeof stopGeneration === "function"
  ));

  checks.push(createCheck(
    "unloadModel",
    typeof unloadModel === "function"
  ));

  checks.push(createCheck(
    "isModelLoaded",
    typeof isModelLoaded === "function"
  ));

  checks.push(createCheck(
    "Настройки модели",
    typeof MODEL_ID === "string" &&
    MODEL_ID.length > 0 &&
    DEVICE === "webgpu" &&
    DTYPE === "q4f16"
  ));

  checks.push(createCheck(
    "Защита загрузки",
    ALLOW_MODEL_LOAD === false
  ));

  checks.push(createCheck(
    "StoppingCriteria",
    stoppingCriteria instanceof InterruptableStoppingCriteria
  ));

  checks.push(createCheck(
    "Метод reset",
    typeof stoppingCriteria.reset === "function"
  ));

  checks.push(createCheck(
    "Метод interrupt",
    typeof stoppingCriteria.interrupt === "function"
  ));

  checks.push(createCheck(
    "Согласованность состояния",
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
      "Базовая проверка AI: " +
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

  // Проверка запрета загрузки.
  let loadBlocked = false;

  try {
    await loadModel();
  } catch (error) {
    loadBlocked =
      String(error.message).includes("заблокирована");
  }

  checks.push(createCheck(
    "Загрузка модели заблокирована",
    loadBlocked
  ));

  // Проверка поведения без загруженной модели.
  let generationBlocked = false;

  if (!generator) {
    try {
      await askAI("Тест");
    } catch (error) {
      generationBlocked =
        String(error.message).includes("Сначала загрузи ИИ");
    }
  }

  checks.push(createCheck(
    "Защита генерации без модели",
    generationBlocked
  ));

  // Проверка безопасной остановки.
  let stopWorks = false;

  try {
    stopGeneration();
    stopWorks = true;
  } catch (error) {
    stopWorks = false;
  }

  checks.push(createCheck(
    "Команда остановки",
    stopWorks
  ));

  // Проверка выгрузки при отсутствии модели.
  let unloadWorks = false;

  if (!generator && !loading && !generating) {
    try {
      unloadWorks = await unloadModel() === true;
    } catch (error) {
      unloadWorks = false;
    }
  }

  checks.push(createCheck(
    "Безопасная выгрузка",
    unloadWorks
  ));

  // Проверка повторного чтения состояния.
  const state = getState();

  checks.push(createCheck(
    "Чтение состояния",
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
      modelLoadingAllowed: ALLOW_MODEL_LOAD
    },
    tokenizer: {
      inspectable: false,
      tested: false,
      reason:
        "Токенизатор отдельно не экспортирован и модель не загружалась."
    },
    limitations: [
      "Реальная загрузка модели не проверялась.",
      "Генерация текста не запускалась.",
      "Реальная работа токенизатора не проверялась.",
      "Фактическое использование GPU моделью не проверялось."
    ],
    report:
      "AI DIAGNOSTICS " +
      AI_DIAGNOSTICS_VERSION +
      "\nРезультат: " + passed + "/" + checks.length +
      "\nОшибок: " + failed
  };
}

// ========================================
// MODEL LOADING
// ========================================

export async function loadModel() {
  if (!ALLOW_MODEL_LOAD) {
    throw new Error(
      "Загрузка временно заблокирована. Ожидается проверка настроек."
    );
  }

  if (generator) return true;

  if (loading) {
    throw new Error("Модель уже загружается");
  }

  loading = true;

  try {
    reportProgress({
      status: "Подготовка WebGPU...",
      progress: 0
    });

    generator = await pipeline(
      "text-generation",
      MODEL_ID,
      {
        device: DEVICE,
        dtype: DTYPE,

        progress_callback: (data) => {
          if (typeof data.progress === "number") {
            reportProgress({
              status: data.status || "Загрузка файлов",
              progress: Math.round(data.progress)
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

    reportProgress({
      status: "Модель готова!",
      progress: 100
    });

    return true;

  } catch (error) {
    generator = null;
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
    throw new Error("Сначала загрузи ИИ");
  }

  if (generating) {
    throw new Error("ИИ уже формирует ответ");
  }

  if (typeof message !== "string" || !message.trim()) {
    throw new Error("Сообщение пустое");
  }

  generating = true;
  stoppingCriteria.reset();

  try {
    const messages = [
      {
        role: "system",
        content:
          "Ты Лара, ИИ-помощница PHONE CONTROL. " +
          "Отвечай на русском языке. " +
          "Отвечай коротко и по существу. " +
          "Не повторяй одно и то же."
      },
      {
        role: "user",
        content: message.trim()
      }
    ];

    const result = await generator(messages, {
      max_new_tokens: 24,
      do_sample: false,
      repetition_penalty: 1.2,
      no_repeat_ngram_size: 3,
      stopping_criteria: [stoppingCriteria]
    });

    const generated = result[0].generated_text;

    if (Array.isArray(generated)) {
      return generated.at(-1)?.content ||
        "Генерация остановлена.";
    }

    return generated || "Генерация остановлена.";

  } finally {
    generating = false;
  }
}

// ========================================
// STOP
// ========================================

export function stopGeneration() {
  if (generating) {
    stoppingCriteria.interrupt();
  }
}

// ========================================
// UNLOAD
// ========================================

export async function unloadModel() {
  if (loading || generating) {
    throw new Error(
      "Дождись завершения текущей операции"
    );
  }

  if (!generator) return true;

  const model = generator;
  generator = null;

  if (typeof model.dispose === "function") {
    await model.dispose();
  }

  reportProgress({
    status: "Модель выгружена",
    progress: 0
  });

  return true;
}

// ========================================
// STATE
// ========================================

export function isModelLoaded() {
  return generator !== null;
}
