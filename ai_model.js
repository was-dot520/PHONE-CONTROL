
import {
  pipeline,
  env,
  InterruptableStoppingCriteria
} from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";

env.allowLocalModels = false;
env.allowRemoteModels = true;

const MODEL_ID =
  "onnx-community/SmolLM2-135M-Instruct-ONNX-MHA";

const DEVICE = "webgpu";
const DTYPE = "q4f16";

// Загрузка модели пока заблокирована.
const ALLOW_MODEL_LOAD = false;

let generator = null;
let loading = false;
let generating = false;
let progressCallback = null;

const stoppingCriteria = new InterruptableStoppingCriteria();

export function setProgressCallback(callback) {
  progressCallback = callback;
}

function reportProgress(data) {
  if (typeof progressCallback === "function") {
    progressCallback(data);
  }
}

// Проверка AI-модуля без загрузки нейросети.
export function checkModel() {
  const checks = [
    {
      name: "pipeline",
      success: typeof pipeline === "function"
    },
    {
      name: "setProgressCallback",
      success: typeof setProgressCallback === "function"
    },
    {
      name: "loadModel",
      success: typeof loadModel === "function"
    },
    {
      name: "askAI",
      success: typeof askAI === "function"
    },
    {
      name: "stopGeneration",
      success: typeof stopGeneration === "function"
    },
    {
      name: "unloadModel",
      success: typeof unloadModel === "function"
    },
    {
      name: "isModelLoaded",
      success: typeof isModelLoaded === "function"
    },
    {
      name: "Настройки модели",
      success:
        typeof MODEL_ID === "string" &&
        DEVICE === "webgpu" &&
        DTYPE === "q4f16"
    },
    {
      name: "Защита загрузки",
      success: ALLOW_MODEL_LOAD === false
    }
  ];

  const passed = checks.filter(item => item.success).length;
  const success = passed === checks.length;

  return {
    success,
    message:
      "Проверка AI-модуля: " +
      passed + "/" + checks.length +
      ". " +
      (success
        ? "Все проверки пройдены. Загрузка модели заблокирована."
        : "Обнаружены проблемы."),
    checks,
    modelLoaded: generator !== null,
    loading,
    generating,
    modelId: MODEL_ID,
    device: DEVICE,
    dtype: DTYPE,
    modelLoadingAllowed: ALLOW_MODEL_LOAD
  };
}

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

export async function askAI(message) {
  if (!generator) {
    throw new Error("Сначала загрузи ИИ");
  }

  if (generating) {
    throw new Error("ИИ уже формирует ответ");
  }

  if (!message || !message.trim()) {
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
      return generated.at(-1)?.content || "Генерация остановлена.";
    }

    return generated || "Генерация остановлена.";

  } finally {
    generating = false;
  }
}

export function stopGeneration() {
  if (generating) {
    stoppingCriteria.interrupt();
  }
}

export async function unloadModel() {
  if (loading || generating) {
    throw new Error("Дождись завершения текущей операции");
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

export function isModelLoaded() {
  return generator !== null;
}
