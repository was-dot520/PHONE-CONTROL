
import testGPU from "./gpu_test.js";

const status = document.getElementById("status");
const chat = document.getElementById("chat");
const input = document.getElementById("command");

const sendButton = document.getElementById("sendButton");
const connectButton = document.getElementById("connectButton");

let aiModule = null;
let isGenerating = false;

function addMessage(text) {
  const message = document.createElement("div");

  message.className = "message";
  message.textContent = text;

  chat.appendChild(message);
  chat.scrollTop = chat.scrollHeight;

  return message;
}

// Отправка сообщения ИИ.
async function sendMessage() {
  const text = input.value.trim();

  if (!text || isGenerating) return;

  if (!aiModule) {
    addMessage("Сначала загрузи ИИ.");
    return;
  }

  addMessage("Ты: " + text);

  input.value = "";
  isGenerating = true;
  sendButton.disabled = true;

  try {
    const answer = await aiModule.askAI(text);
    addMessage("ИИ: " + answer);
  } catch (error) {
    addMessage("Ошибка ИИ: " + error.message);
    console.error(error);
  } finally {
    isGenerating = false;
    sendButton.disabled = false;
  }
}

// Подключение телефона.
function connect() {
  status.textContent = "● Ожидание подключения";
  status.style.color = "#f0ad4e";

  addMessage("Ожидание подключения телефона.");
}

// Проверка GPU.
async function checkGPU() {
  addMessage("Проверка WebGPU...");

  try {
    const result = await testGPU();

    if (!result.success) {
      throw new Error(result.message);
    }

    addMessage("GPU: WebGPU успешно запущен!");

  } catch (error) {
    addMessage("Ошибка GPU: " + error.message);
  }
}

// Загрузка ИИ.
async function loadAI() {
  if (aiModule) {
    addMessage("ИИ уже загружен.");
    return;
  }

  loadAIButton.disabled = true;
  loadAIButton.textContent = "Загрузка...";

  status.textContent = "● Загружается ИИ";
  status.style.color = "#f0ad4e";

  addMessage("Начинаю загрузку Qwen3 0.6B...");

  try {
    const module = await import("./ai_model.js");

    await module.loadModel();

    aiModule = module;

    addMessage("ИИ успешно загружен! Можешь задавать вопросы.");

    status.textContent = "● ИИ готов";
    status.style.color = "#45cf83";

    loadAIButton.textContent = "ИИ загружен";

  } catch (error) {
    addMessage("Ошибка загрузки ИИ: " + error.message);

    status.textContent = "● Ошибка загрузки";
    status.style.color = "#e45b5b";

    loadAIButton.textContent = "Повторить загрузку";
    loadAIButton.disabled = false;

    console.error("AI ERROR:", error);
  }
}

// Создаём кнопку загрузки ИИ.
const loadAIButton = document.createElement("button");

loadAIButton.textContent = "Загрузить ИИ";
loadAIButton.className = "launch";

connectButton.parentNode.insertBefore(
  loadAIButton,
  connectButton
);

loadAIButton.addEventListener("click", loadAI);

sendButton.addEventListener("click", sendMessage);

connectButton.addEventListener("click", connect);

input.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    sendMessage();
  }
});

addMessage("Система JavaScript успешно запущена.");

checkGPU();
