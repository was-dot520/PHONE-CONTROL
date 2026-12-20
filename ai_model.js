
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
          const file = data.file
            ? data.file.split("/").pop()
            : "Файл модели";

          if (typeof data.progress === "number") {
            reportProgress({
              status: "Загрузка: " + file,
              progress: Math.round(data.progress)
            });
          } else if (data.status === "done") {
            reportProgress({
              status: "Файл загружен: " + file,
              progress: 100
            });
          } else {
            reportProgress({
              status: data.status || "Подготовка модели...",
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

  if (!message || !message.trim()) {
    throw new Error("Сообщение пустое");
  }

  const messages = [
    {
      role: "system",
      content:
        "Ты полезный ИИ-помощник PHONE CONTROL. " +
        "Отвечай на русском языке. " +
        "Пиши понятно и кратко."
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
}

export function isModelLoaded() {
  return generator !== null;
}
