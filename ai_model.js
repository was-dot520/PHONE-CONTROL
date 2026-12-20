
import {
  pipeline,
  env
} from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";

env.allowLocalModels = false;
env.allowRemoteModels = true;

const MODEL_ID = "onnx-community/Qwen3-0.6B-ONNX";

let generator = null;
let loading = false;
let progressCallback = null;

export function setProgressCallback(callback) {
  progressCallback = callback;
}

function reportProgress(progress) {
  if (progressCallback) {
    progressCallback(progress);
  }
}

export async function loadModel() {
  if (generator) return true;
  if (loading) throw new Error("Модель уже загружается");

  loading = true;

  try {
    reportProgress({
      status: "Загрузка модели",
      progress: 0
    });

    generator = await pipeline(
      "text-generation",
      MODEL_ID,
      {
        device: "webgpu",
        dtype: "q4f16",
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
      status: "ИИ готов!",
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
    throw new Error("Сначала необходимо загрузить модель");
  }

  if (!message || !message.trim()) {
    throw new Error("Сообщение пустое");
  }

  const messages = [
    {
      role: "system",
      content: "Ты полезный ИИ-помощник PHONE CONTROL. Отвечай на русском языке."
    },
    {
      role: "user",
      content: message
    }
  ];

  const result = await generator(messages, {
    max_new_tokens: 256,
    do_sample: false
  });

  return result[0].generated_text.at(-1).content;
}

export function isModelLoaded() {
  return generator !== null;
}
