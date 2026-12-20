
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

  addMessage("PHONE CONTROL: Ожидание подключения телефона.");
}

async function checkGPU() {
  addMessage("Проверка WebGPU...");

  const result = await testGPU();

  if (result.success) {
    addMessage("GPU: " + result.message);
    status.textContent = "● GPU готов";
    status.style.color = "#45cf83";
  } else {
    addMessage("GPU: " + result.message);
    status.textContent = "● GPU недоступен";
    status.style.color = "#e45b5b";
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
