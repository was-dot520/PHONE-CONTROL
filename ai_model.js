
import {
  pipeline,
  env
} from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";

// Разрешаем скачивание модели из Hugging Face.
env.allowLocalModels = false;
env.allowRemoteModels = true;

// ID нашей нейросети.
const MODEL_ID = "onnx-community/Qwen3-0.6B-ONNX";

let generator = null;
let loading = false;

// Загрузка нейросети.
export async function loadModel() {
  if (generator) {
    return true;
  }

  if (loading) {
    throw new Error("Модель уже загружается");
  }

  loading = true;

  try {
    generator = await pipeline(
      "text-generation",
      MODEL_ID,
      {
        device: "webgpu",
        dtype: "q4f16"
      }
    );

    return true;

  } catch (error) {
    generator = null;
    throw error;

  } finally {
    loading = false;
  }
}

// Отправка сообщения нейросети.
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

// Проверка состояния модели.
export function isModelLoaded() {
  return generator !== null;
}
