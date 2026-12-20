
import testGPU from "./gpu_test.js";

const status = document.getElementById("status");
const chat = document.getElementById("chat");
const input = document.getElementById("command");

const sendButton = document.getElementById("sendButton");
const connectButton = document.getElementById("connectButton");

function addMessage(text) {
  const message = document.createElement("div");
  message.className = "message";
  message.textContent = text;
  chat.appendChild(message);
  chat.scrollTop = chat.scrollHeight;
}

function sendMessage() {
  const text = input.value.trim();
  if (!text) return;

  addMessage("Ты: " + text);
  input.value = "";
  input.focus();
}

function connect() {
  status.textContent = "● Ожидание подключения";
  status.style.color = "#f0ad4e";
  addMessage("Ожидание подключения телефона.");
}

async function checkGPU() {
  addMessage("Начинаю проверку GPU...");

  try {
    if (!window.isSecureContext) {
      throw new Error("Сайт открыт без безопасного HTTPS-соединения");
    }

    if (!navigator.gpu) {
      throw new Error("navigator.gpu отсутствует");
    }

    addMessage("WebGPU API найден. Запрашиваю адаптер...");

    const result = await testGPU();

    if (!result.success) {
      throw new Error(result.message);
    }

    addMessage("УСПЕХ: " + result.message);

    status.textContent = "● GPU готов";
    status.style.color = "#45cf83";

  } catch (error) {
    addMessage("ОШИБКА GPU: " + error.message);

    status.textContent = "● Ошибка GPU";
    status.style.color = "#e45b5b";

    console.error("PHONE CONTROL GPU ERROR:", error);
  }
}

sendButton.addEventListener("click", sendMessage);
connectButton.addEventListener("click", connect);

input.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    sendMessage();
  }
});

addMessage("Система JavaScript успешно запущена.");

checkGPU();
