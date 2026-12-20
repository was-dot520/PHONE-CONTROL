
import testGPU from "./gpu_test.js";

const status = document.getElementById("status");
const chat = document.getElementById("chat");
const input = document.getElementById("command");

const sendButton = document.getElementById("sendButton");
const connectButton = document.getElementById("connectButton");

const loadingPanel = document.getElementById("loadingPanel");
const loadingPercent = document.getElementById("loadingPercent");
const loadingFill = document.getElementById("loadingFill");
const loadingStage = document.getElementById("loadingStage");

let aiModule = null;
let isGenerating = false;
let isLoading = false;

function addMessage(text) {
  const message = document.createElement("div");
  message.className = "message";
  message.textContent = text;

  chat.appendChild(message);
  chat.scrollTop = chat.scrollHeight;

  return message;
}

function updateProgress(data) {
  loadingPanel.style.display = "block";

  loadingStage.textContent =
    data.status || "Загрузка модели...";

  if (typeof data.progress === "number") {
    const value = Math.max(
      0,
      Math.min(100, data.progress)
    );

    loadingPercent.textContent = value + "%";
    loadingFill.style.width = value + "%";
  } else {
    loadingPercent.textContent = "Подготовка...";
  }
}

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

function connect() {
  status.textContent = "● Ожидание подключения";
  status.style.color = "#f0ad4e";

  addMessage(
    "PHONE CONTROL: Ожидание подключения телефона."
  );
}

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
    console.error(error);
  }
}

async function loadAI() {
  if (aiModule) {
    addMessage("ИИ уже загружен.");
    return;
  }

  if (isLoading) return;

  isLoading = true;
  loadAIButton.disabled = true;
  loadAIButton.textContent = "Загрузка...";

  status.textContent = "● Загружается ИИ";
  status.style.color = "#f0ad4e";

  loadingPanel.style.display = "block";
  loadingPercent.textContent = "0%";
  loadingFill.style.width = "0%";
  loadingStage.textContent = "Подготовка загрузки...";

  addMessage("Начинаю загрузку Qwen3 0.6B...");

  try {
    const module = await import("./ai_model.js");

    module.setProgressCallback(updateProgress);

    await module.loadModel();

    aiModule = module;

    updateProgress({
      status: "ИИ успешно загружен!",
      progress: 100
    });

    addMessage("ИИ успешно загружен! Можешь задавать вопросы.");

    status.textContent = "● ИИ готов";
    status.style.color = "#45cf83";

    loadAIButton.textContent = "ИИ загружен";
  } catch (error) {
    addMessage("Ошибка загрузки ИИ: " + error.message);

    loadingStage.textContent =
      "Ошибка: " + error.message;

    status.textContent = "● Ошибка загрузки";
    status.style.color = "#e45b5b";

    loadAIButton.textContent = "Повторить загрузку";

    console.error("AI ERROR:", error);
  } finally {
    isLoading = false;

    if (!aiModule) {
      loadAIButton.disabled = false;
    }
  }
}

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
