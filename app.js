
const status = document.getElementById("status");
const chat = document.getElementById("chat");
const input = document.getElementById("command");

const buttons = {
  connect: document.getElementById("connectButton"),
  load: document.getElementById("loadAIButton"),
  unload: document.getElementById("unloadAIButton"),
  stopAI: document.getElementById("stopAIButton"),
  checkAI: document.getElementById("checkAIButton"),
  memory: document.getElementById("memoryButton"),
  gpu: document.getElementById("gpuButton"),
  stopGPU: document.getElementById("stopGPUButton"),
  send: document.getElementById("sendButton")
};

let aiModule = null;
let gpuModule = null;
let aiLoading = false;
let gpuChecking = false;

function setStatus(message) {
  if (status) status.textContent = message;
}

function addMessage(message, type = "system") {
  if (!chat) {
    if (status) status.textContent = String(message);
    return;
  }

  const element = document.createElement("div");
  element.className = `message ${type}`;
  element.textContent = String(message);
  chat.appendChild(element);
  chat.scrollTop = chat.scrollHeight;
}

function setLoading(percent, message) {
  const panel = document.getElementById("loadingPanel");
  const value = Math.max(0, Math.min(100, percent));

  if (panel) panel.style.display = "block";

  const percentElement = document.getElementById("loadingPercent");
  const fill = document.getElementById("loadingFill");
  const stage = document.getElementById("loadingStage");

  if (percentElement) percentElement.textContent = `${value}%`;
  if (fill) fill.style.width = `${value}%`;
  if (stage) stage.textContent = message;
}

function hideLoading() {
  const panel = document.getElementById("loadingPanel");
  if (panel) panel.style.display = "none";
}

// GPU MODULE

async function getGPUModule() {
  if (!gpuModule) {
    addMessage("Подключаю GPU-модуль...");

    gpuModule = await import("./gpu_test.js?v=5");

    if (typeof gpuModule.default !== "function") {
      throw new Error("Не найдена функция testGPU");
    }

    if (typeof gpuModule.stopTest !== "function") {
      throw new Error("Не найдена функция stopTest");
    }

    addMessage("GPU-модуль подключён.");
  }

  return gpuModule;
}

async function checkGPU() {
  if (gpuChecking) {
    addMessage("GPU-тест уже выполняется.");
    return;
  }

  gpuChecking = true;

  if (buttons.gpu) buttons.gpu.disabled = true;
  if (buttons.stopGPU) buttons.stopGPU.disabled = false;

  try {
    addMessage("Запускаю GPU TEST 3.0...");

    const module = await getGPUModule();
    const result = await module.default();

    addMessage(result.message || "Тест завершён.");

    if (result.gpu) addMessage("GPU: " + result.gpu);
    if (result.vendor) addMessage("Производитель: " + result.vendor);

    addMessage(
      result.success
        ? "GPU TEST 3.0 завершён успешно."
        : "GPU TEST 3.0 завершён с ошибками."
    );
  } catch (error) {
    addMessage("ОШИБКА GPU: " + (error.message || error));
  } finally {
    gpuChecking = false;

    if (buttons.gpu) buttons.gpu.disabled = false;
    if (buttons.stopGPU) buttons.stopGPU.disabled = true;
  }
}

async function stopGPU() {
  if (!gpuChecking || !gpuModule) {
    addMessage("GPU-тест сейчас не выполняется.");
    return;
  }

  try {
    addMessage("Отправляю команду остановки...");
    const result = await gpuModule.stopTest();

    if (result) addMessage(result);
  } catch (error) {
    addMessage("Ошибка остановки: " + error.message);
  }
}

// MEMORY

function checkMemory() {
  addMessage("Проверяю память...");

  if (navigator.deviceMemory) {
    addMessage("Оценка общей RAM: " + navigator.deviceMemory + " ГБ");
  } else {
    addMessage("Объём RAM браузеру неизвестен.");
  }

  if (performance.memory?.jsHeapSizeLimit) {
    const limit = performance.memory.jsHeapSizeLimit / 1024 / 1024;
    addMessage("Лимит JavaScript Heap: " + Math.round(limit) + " МБ");
  } else {
    addMessage("Информация о JavaScript Heap недоступна.");
  }

  addMessage("Эти значения не показывают свободную RAM.");
}

// AI MODULE

async function getAIModule() {
  if (!aiModule) {
    aiModule = await import("./ai_model.js?v=2");
  }

  return aiModule;
}

async function checkAIModule() {
  addMessage("Проверяю ИИ-модуль...");

  try {
    const module = await getAIModule();

    const required = [
      "loadModel",
      "askAI",
      "stopGeneration",
      "unloadModel",
      "isModelLoaded",
      "setProgressCallback"
    ];

    const missing = required.filter(
      name => typeof module[name] !== "function"
    );

    if (missing.length) {
      addMessage("Не найдены функции: " + missing.join(", "));
      return;
    }

    addMessage("ИИ-модуль подключён.");
    addMessage("Все 6 функций найдены.");
    addMessage("Веса модели не загружались.");
  } catch (error) {
    addMessage("Ошибка ИИ-модуля: " + error.message);
  }
}

async function loadAI() {
  if (aiLoading) {
    addMessage("Загрузка уже выполняется.");
    return;
  }

  aiLoading = true;
  if (buttons.load) buttons.load.disabled = true;

  try {
    const module = await getAIModule();

    if (module.isModelLoaded()) {
      addMessage("ИИ уже загружен.");
      return;
    }

    module.setProgressCallback(data => {
      setLoading(
        typeof data.progress === "number" ? data.progress : 0,
        data.status || "Загрузка модели..."
      );
    });

    setLoading(0, "Подготовка...");
    addMessage("Запрашиваю загрузку ИИ...");

    await module.loadModel();

    setLoading(100, "Готово!");
    addMessage("Загрузка завершена.");
  } catch (error) {
    hideLoading();
    addMessage("Ошибка загрузки: " + error.message);
  } finally {
    aiLoading = false;
    if (buttons.load) buttons.load.disabled = false;
  }
}

async function unloadAI() {
  try {
    const module = await getAIModule();
    await module.unloadModel();

    hideLoading();
    addMessage("ИИ выгружен.");
  } catch (error) {
    addMessage("Ошибка выгрузки: " + error.message);
  }
}

async function stopAI() {
  try {
    const module = await getAIModule();
    module.stopGeneration();
    addMessage("Запрос на остановку генерации отправлен.");
  } catch (error) {
    addMessage("Ошибка: " + error.message);
  }
}

// CHAT

async function sendMessage() {
  if (!input) return;

  const message = input.value.trim();
  if (!message) return;

  addMessage(message, "user");
  input.value = "";

  try {
    const module = await getAIModule();

    if (!module.isModelLoaded()) {
      addMessage("Сначала необходимо загрузить ИИ.");
      return;
    }

    addMessage("Лара формирует ответ...");

    const answer = await module.askAI(message);
    addMessage(answer, "assistant");
  } catch (error) {
    addMessage("Ошибка ответа: " + error.message);
  }
}

// INITIALIZATION

function initialize() {
  setStatus("PHONE CONTROL 1.0.0");

  addMessage("PHONE CONTROL запущен.");
  addMessage("Система управления подключена.");
  addMessage("Ожидаю команду...");

  if (buttons.connect) {
    buttons.connect.addEventListener("click", () => {
      addMessage("Подключение телефона пока не реализовано.");
    });
  }

  if (buttons.gpu) {
    buttons.gpu.addEventListener("click", checkGPU);
  }

  if (buttons.stopGPU) {
    buttons.stopGPU.addEventListener("click", stopGPU);
    buttons.stopGPU.disabled = true;
  }

  if (buttons.memory) {
    buttons.memory.addEventListener("click", checkMemory);
  }

  if (buttons.checkAI) {
    buttons.checkAI.addEventListener("click", checkAIModule);
  }

  if (buttons.load) {
    buttons.load.addEventListener("click", loadAI);
  }

  if (buttons.unload) {
    buttons.unload.addEventListener("click", unloadAI);
  }

  if (buttons.stopAI) {
    buttons.stopAI.addEventListener("click", stopAI);
  }

  if (buttons.send) {
    buttons.send.addEventListener("click", sendMessage);
  }

  if (input) {
    input.addEventListener("keydown", event => {
      if (event.key === "Enter") sendMessage();
    });
  }

  hideLoading();
}

window.addEventListener("error", event => {
  addMessage("Ошибка JavaScript: " + event.message);
});

window.addEventListener("unhandledrejection", event => {
  addMessage("Ошибка модуля: " + String(event.reason));
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialize);
} else {
  initialize();
}
