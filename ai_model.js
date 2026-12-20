
import {
  pipeline,
  env
} from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";

env.allowLocalModels = false;
env.allowRemoteModels = true;

const MODEL_ID =
  "onnx-community/SmolLM2-135M-Instruct-ONNX-MHA";

let generator = null;
let loading = false;
let generating = false;
let progressCallback = null;

export function setProgressCallback(callback) {
  progressCallback = callback;
}

function reportProgress(data) {
  if (typeof progressCallback === "function") {
    progressCallback(data);
  }
}

export async function loadModel() {
  if (generator) return true;

  if (loading) {
    throw new Error("Модель уже загружается");
  }

  loading = true;

  try {
    reportProgress({
      status: "Подготовка модели...",
      progress: 0
    });

    generator = await pipeline(
      "text-generation",
      MODEL_ID,
      {
        dtype: "q4",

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
    throw new Error("Сначала загрузи модель");
  }

  if (generating) {
    throw new Error("ИИ уже формирует ответ");
  }

  if (!message || !message.trim()) {
    throw new Error("Сообщение пустое");
  }

  generating = true;

  try {
    const messages = [
      {
        role: "system",
        content:
          "Ты полезный ИИ-помощник PHONE CONTROL. " +
          "Отвечай на русском языке кратко и понятно."
      },
      {
        role: "user",
        content: message
      }
    ];

    const result = await generator(messages, {
      max_new_tokens: 48,
      do_sample: false
    });

    return result[0].generated_text.at(-1).content;

  } finally {
    generating = false;
  }
}

export async function unloadModel() {
  if (loading || generating) {
    throw new Error("Дождись завершения текущей операции");
  }

  if (!generator) {
    return true;
  }

  const model = generator;
  generator = null;

  await model.dispose();

  reportProgress({
    status: "Модель выгружена",
    progress: 0
  });

  return true;
}

export function isModelLoaded() {
  return generator !== null;
}
