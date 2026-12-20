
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
  addMessage("PHONE CONTROL: Ожидание подключения телефона.");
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
  }
}

function createProgressBar() {
  const container = document.createElement("div");
  container.className = "message";

  const title = document.createElement("div");
  title.textContent = "Загрузка ИИ";
  title.style.marginBottom = "10px";

  const percent = document.createElement("div");
  percent.textContent = "Ожидание...";
  percent.style.marginBottom = "8px";

  const track = document.createElement("div");
  track.style.height = "10px";
  track.style.background = "#101116";
  track.style.borderRadius = "10px";
  track.style.overflow = "hidden";

  const fill = document.createElement("div");
  fill.style.height = "100%";
  fill.style.width = "0%";
  fill.style.background = "#3978e8";
  fill.style.borderRadius = "10px";
  fill.style.transition = "width 0.3s ease";

  const stage = document.createElement("div");
  stage.style.fontSize = "12px";
  stage.style.color = "#9ba3b8";
  stage.style.marginTop = "8px";

  track.appendChild(fill);
  container.append(title, percent, track, stage);
  chat.appendChild(container);

  return function updateProgress(data) {
    stage.textContent = data.status || "Загрузка...";

    if (typeof data.progress === "number") {
      const value = Math.max(0, Math.min(100, data.progress));
      fill.style.width = value + "%";
      percent.textContent = value + "%";
    } else {
      percent.textContent = "Подготовка...";
    }

    chat.scrollTop = chat.scrollHeight;
  };
}

async function loadAI() {
  if (aiModule) {
    addMessage("ИИ уже загружен.");
    return;
  }

  loadAIButton.disabled = true;
  loadAIButton.textContent = "Загрузка...";
  status.textContent = "● Загружается ИИ";
  status.style.color = "#f0ad4e";

  const updateProgress = createProgressBar();

  try {
    const module = await import("./ai_model.js");

    module.setProgressCallback(updateProgress);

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
