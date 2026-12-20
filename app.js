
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
let isChecking = false;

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
  loadingStage.textContent = data.status || "Загрузка модели...";

  if (typeof data.progress === "number") {
    const value = Math.max(0, Math.min(100, data.progress));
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
  stopButton.disabled = false;
  unloadButton.disabled = true;

  try {
    const answer = await aiModule.askAI(text);
    addMessage("ИИ: " + answer);
  } catch (error) {
    addMessage("Ошибка ИИ: " + error.message);
    console.error(error);
  } finally {
    isGenerating = false;
    sendButton.disabled = false;
    stopButton.disabled = true;
    unloadButton.disabled = false;
  }
}

function stopAI() {
  if (!isGenerating || !aiModule) return;

  aiModule.stopGeneration();
  stopButton.disabled = true;
  addMessage("Команда остановки отправлена.");
}

function connect() {
  status.textContent = "● Ожидание подключения";
  status.style.color = "#f0ad4e";
  addMessage("PHONE CONTROL: Ожидание подключения телефона.");
}

async function checkGPU() {
  if (isChecking || isLoading || isGenerating) return;

  isChecking = true;
  gpuButton.disabled = true;
  gpuButton.textContent = "Проверка GPU...";

  try {
    addMessage("Проверяю поддержку WebGPU...");

    const result = await testGPU();

    addMessage(result.message);

    if (result.available) {
      addMessage("GPU: " + result.gpu);
      addMessage("Производитель: " + result.vendor);
      addMessage("WebGPU доступен. Модель не запускалась.");
    } else {
      addMessage("WebGPU недоступен. Модель не запускалась.");
    }

  } catch (error) {
    addMessage("Ошибка проверки GPU: " + error.message);
  } finally {
    isChecking = false;
    gpuButton.disabled = false;
    gpuButton.textContent = "Проверить GPU";
  }
}

async function checkMemory() {
  if (isChecking || isLoading || isGenerating) return;

  isChecking = true;
  memoryButton.disabled = true;
  memoryButton.textContent = "Проверка...";

  try {
    if (performance.memory) {
      const memory = performance.memory;

      addMessage(
        "Используется JS-памяти: " +
        (memory.usedJSHeapSize / 1024 / 1024).toFixed(1) + " МБ"
      );

      addMessage(
        "Выделено JS-памяти: " +
        (memory.totalJSHeapSize / 1024 / 1024).toFixed(1) + " МБ"
      );

      addMessage(
        "Лимит JS-памяти браузера: " +
        (memory.jsHeapSizeLimit / 1024 / 1024).toFixed(1) + " МБ"
      );

      addMessage("Это не показатель свободной RAM телефона.");
    } else {
      addMessage("Браузер не предоставляет performance.memory.");
    }

    if (navigator.deviceMemory) {
      addMessage(
        "Оценка общего объёма RAM: около " +
        navigator.deviceMemory + " ГБ."
      );
    } else {
      addMessage("Объём RAM устройству браузер не сообщает.");
    }

    addMessage("Проверка памяти завершена. Модель не запускалась.");

  } catch (error) {
    addMessage("Ошибка проверки памяти: " + error.message);
  } finally {
    isChecking = false;
    memoryButton.disabled = false;
    memoryButton.textContent = "Проверить память";
  }
}

async function loadAI() {
  if (aiModule || isLoading || isChecking) return;

  isLoading = true;
  loadAIButton.disabled = true;
  loadAIButton.textContent = "Загрузка...";

  status.textContent = "● Загружается ИИ";
  status.style.color = "#f0ad4e";

  loadingPanel.style.display = "block";
  loadingPercent.textContent = "0%";
  loadingFill.style.width = "0%";
  loadingStage.textContent = "Подготовка CPU...";

  addMessage("Начинаю загрузку SmolLM2 135M...");

  try {
    const module = await import("./ai_model.js?v=2");
    module.setProgressCallback(updateProgress);

    await module.loadModel();

    aiModule = module;

    updateProgress({
      status: "ИИ успешно загружен!",
      progress: 100
    });

    addMessage("ИИ готов!");

    status.textContent = "● ИИ готов";
    status.style.color = "#45cf83";

    loadAIButton.textContent = "ИИ загружен";
    unloadButton.disabled = false;

  } catch (error) {
    addMessage("Ошибка загрузки: " + error.message);
    loadingStage.textContent = "Ошибка загрузки";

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

async function unloadAI() {
  if (isLoading || isGenerating) {
    addMessage("Дождись завершения текущей операции.");
    return;
  }

  if (!aiModule) {
    addMessage("ИИ ещё не загружен.");
    return;
  }

  try {
    await aiModule.unloadModel();
    aiModule = null;

    loadAIButton.disabled = false;
    loadAIButton.textContent = "Загрузить ИИ";
    unloadButton.disabled = true;

    loadingPanel.style.display = "none";

    status.textContent = "● ИИ выгружен";
    status.style.color = "#f0ad4e";

    addMessage("ИИ выгружен.");

  } catch (error) {
    addMessage("Ошибка выгрузки: " + error.message);
  }
}

const loadAIButton = document.createElement("button");
loadAIButton.textContent = "Загрузить ИИ";
loadAIButton.className = "launch";

const unloadButton = document.createElement("button");
unloadButton.textContent = "Выгрузить ИИ";
unloadButton.className = "launch";
unloadButton.disabled = true;

const stopButton = document.createElement("button");
stopButton.textContent = "Остановить";
stopButton.className = "launch";
stopButton.disabled = true;

const checkButton = document.createElement("button");
checkButton.textContent = "Проверить ИИ-модуль";
checkButton.className = "launch";

const memoryButton = document.createElement("button");
memoryButton.textContent = "Проверить память";
memoryButton.className = "launch";

const gpuButton = document.createElement("button");
gpuButton.textContent = "Проверить GPU";
gpuButton.className = "launch";

connectButton.parentNode.insertBefore(loadAIButton, connectButton);
connectButton.parentNode.insertBefore(unloadButton, connectButton);
connectButton.parentNode.insertBefore(stopButton, connectButton);
connectButton.parentNode.insertBefore(checkButton, connectButton);
connectButton.parentNode.insertBefore(memoryButton, connectButton);
connectButton.parentNode.insertBefore(gpuButton, connectButton);

loadAIButton.addEventListener("click", loadAI);
unloadButton.addEventListener("click", unloadAI);
stopButton.addEventListener("click", stopAI);
checkButton.addEventListener("click", checkAIModule);
memoryButton.addEventListener("click", checkMemory);
gpuButton.addEventListener("click", checkGPU);

async function checkAIModule() {
  if (isChecking || isLoading || isGenerating) return;

  isChecking = true;
  checkButton.disabled = true;
  checkButton.textContent = "Проверка...";

  try {
    const module = await import("./ai_model.js?v=2");

    const requiredFunctions = [
      "setProgressCallback",
      "loadModel",
      "askAI",
      "stopGeneration",
      "unloadModel",
      "isModelLoaded"
    ];

    const missing = requiredFunctions.filter(
      name => typeof module[name] !== "function"
    );

    if (missing.length > 0) {
      throw new Error("Отсутствуют функции: " + missing.join(", "));
    }

    addMessage("✓ ai_model.js подключён.");
    addMessage("✓ Все 6 функций найдены.");
    addMessage("✓ Веса модели не загружались.");

  } catch (error) {
    addMessage("Ошибка проверки: " + error.message);
  } finally {
    isChecking = false;
    checkButton.disabled = false;
    checkButton.textContent = "Проверить ИИ-модуль";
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
