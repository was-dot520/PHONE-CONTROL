
const APP_VERSION = "2.1.0";

const AI_MODULE = "./ai_model.js?v=2";
const GPU_MODULE = "./gpu_test.js?v=7";

const $ = id => document.getElementById(id);

const ui = {
  status: $("status"),
  chat: $("chat"),
  command: $("command"),
  send: $("sendButton"),

  loadingPanel: $("loadingPanel"),
  loadingPercent: $("loadingPercent"),
  loadingFill: $("loadingFill"),
  loadingStage: $("loadingStage"),

  connect: $("connectButton"),
  loadAI: $("loadAIButton"),
  unloadAI: $("unloadAIButton"),
  stopAI: $("stopAIButton"),
  checkAI: $("checkAIButton"),
  memory: $("memoryButton"),
  gpu: $("gpuButton"),
  stopGPU: $("stopGPUButton")
};

const state = {
  connected: false,
  ai: null,
  gpu: null,
  gpuRunning: false,
  aiLoading: false
};

function message(text, type = "normal") {
  if (!ui.chat) return;

  const item = document.createElement("div");
  item.className = "message";

  const prefixes = {
    normal: "",
    success: "✓ ",
    error: "❌ ",
    system: "⚙️ "
  };

  item.textContent = (prefixes[type] || "") + String(text);
  ui.chat.appendChild(item);
  ui.chat.scrollTop = ui.chat.scrollHeight;
}

function setStatus(text) {
  if (ui.status) {
    ui.status.textContent = "● " + text;
  }
}

function loading(percent, stage) {
  if (ui.loadingPanel) {
    ui.loadingPanel.style.display = "block";
  }

  if (ui.loadingPercent) {
    ui.loadingPercent.textContent = percent + "%";
  }

  if (ui.loadingFill) {
    ui.loadingFill.style.width = percent + "%";
  }

  if (ui.loadingStage) {
    ui.loadingStage.textContent = stage;
  }
}

function hideLoading() {
  if (ui.loadingPanel) {
    ui.loadingPanel.style.display = "none";
  }
}

function showError(error, title = "Ошибка") {
  message(`${title}: ${error?.message || error}`, "error");
  setStatus(title);
  hideLoading();
}

async function getAI() {
  if (!state.ai) {
    message("Подключаю AI-модуль...", "system");
    state.ai = await import(AI_MODULE);
    message("AI-модуль подключён.", "success");
  }

  return state.ai;
}

async function getGPU() {
  if (!state.gpu) {
    message("Подключаю GPU-модуль...", "system");

    state.gpu = await import(GPU_MODULE);

    if (typeof state.gpu.default !== "function") {
      throw new Error("Функция testGPU не найдена.");
    }

    message("GPU-модуль подключён.", "success");
  }

  return state.gpu;
}

// Подключение
async function connectPhone() {
  state.connected = true;
  setStatus("Система подключена");
  message("Телефон подключён к PHONE CONTROL.", "success");
}

// Проверка AI
async function checkAI() {
  try {
    message("Проверяю AI-модуль...", "system");

    const ai = await getAI();

    const functions = [
      "loadModel",
      "unloadModel",
      "stopGeneration",
      "generate",
      "getStatus",
      "checkModel"
    ];

    let passed = 0;

    for (const name of functions) {
      const ok = typeof ai[name] === "function";
      message(`${ok ? "✓" : "✗"} ${name}: ${ok ? "доступна" : "не найдена"}`);
      if (ok) passed++;
    }

    message(`Результат: ${passed}/${functions.length}`, passed === functions.length ? "success" : "error");

  } catch (error) {
    showError(error, "Ошибка проверки AI");
  }
}

// Загрузка AI
async function loadAI() {
  if (state.aiLoading) {
    message("AI уже загружается.");
    return;
  }

  state.aiLoading = true;

  try {
    const ai = await getAI();

    if (typeof ai.loadModel !== "function") {
      throw new Error("loadModel не найдена.");
    }

    message("Передаю команду загрузки AI...", "system");
    loading(10, "Подготовка AI...");

    const result = await ai.loadModel();

    message(result ?? "Команда загрузки завершена.", "success");

  } catch (error) {
    showError(error, "Ошибка загрузки AI");
  } finally {
    state.aiLoading = false;
    hideLoading();
  }
}

// Выгрузка AI
async function unloadAI() {
  try {
    const ai = await getAI();

    if (typeof ai.unloadModel !== "function") {
      throw new Error("unloadModel не найдена.");
    }

    const result = await ai.unloadModel();
    message(result ?? "Команда выгрузки отправлена.", "success");

  } catch (error) {
    showError(error, "Ошибка выгрузки AI");
  }
}

// Остановка AI
async function stopAI() {
  try {
    const ai = await getAI();

    if (typeof ai.stopGeneration !== "function") {
      throw new Error("stopGeneration не найдена.");
    }

    const result = await ai.stopGeneration();
    message(result ?? "Команда остановки отправлена.", "success");

  } catch (error) {
    showError(error, "Ошибка остановки AI");
  }
}

// Память
function checkMemory() {
  message("ПРОВЕРКА ПАМЯТИ", "system");

  if (navigator.deviceMemory) {
    message(`Оценка памяти устройства: ${navigator.deviceMemory} GB`);
  } else {
    message("navigator.deviceMemory недоступен.");
  }

  if (performance.memory) {
    const m = performance.memory;

    message(`Используется JS heap: ${(m.usedJSHeapSize / 1048576).toFixed(2)} MB`);
    message(`Размер JS heap: ${(m.totalJSHeapSize / 1048576).toFixed(2)} MB`);
    message(`Лимит JS heap: ${(m.jsHeapSizeLimit / 1048576).toFixed(2)} MB`);
  } else {
    message("Подробная информация о JS heap недоступна.");
  }

  message("Эти значения не показывают точный объём свободной RAM.", "system");
}

// GPU TEST 3.0
async function checkGPU() {
  if (state.gpuRunning) {
    message("GPU-тест уже выполняется.");
    return;
  }

  state.gpuRunning = true;

  if (ui.gpu) ui.gpu.disabled = true;
  if (ui.stopGPU) ui.stopGPU.disabled = false;

  message("Запускаю GPU TEST 3.0...", "system");
  setStatus("Выполняется GPU TEST 3.0");
  loading(5, "Подключение GPU-модуля...");

  try {
    const gpu = await getGPU();

    message("Начинаю проверку GPU...", "system");
    loading(15, "Запуск вычислений...");

    const result = await gpu.default();

    hideLoading();

    if (result?.message) {
      message(result.message, result.success ? "success" : "error");
    } else {
      message(JSON.stringify(result, null, 2), result?.success ? "success" : "error");
    }

    if (result?.success) {
      setStatus("GPU TEST 3.0 успешно завершён");
    } else {
      setStatus("GPU TEST 3.0 завершён с ошибками");
    }

  } catch (error) {
    showError(error, "ОШИБКА GPU");
  } finally {
    state.gpuRunning = false;

    if (ui.gpu) ui.gpu.disabled = false;
    if (ui.stopGPU) ui.stopGPU.disabled = true;

    hideLoading();
  }
}

// Остановка GPU
async function stopGPU() {
  try {
    if (!state.gpuRunning) {
      message("GPU-тест сейчас не выполняется.");
      return;
    }

    if (!state.gpu) {
      message("GPU-модуль ещё не загружен.");
      return;
    }

    if (typeof state.gpu.stopTest !== "function") {
      throw new Error("Функция stopTest не найдена.");
    }

    message("Отправляю команду остановки GPU...", "system");

    const result = await state.gpu.stopTest();

    message(result ?? "Команда остановки отправлена.", "success");

  } catch (error) {
    showError(error, "Ошибка остановки GPU");
  }
}

// Команды
async function sendMessage() {
  const text = ui.command?.value.trim();

  if (!text) return;

  message("Вы: " + text);
  ui.command.value = "";

  const command = text.toLowerCase();

  if (["помощь", "help"].includes(command)) {
    message(
      "Команды:\n" +
      "подключить\n" +
      "gpu\n" +
      "stop gpu\n" +
      "память\n" +
      "проверка ai\n" +
      "загрузить ai\n" +
      "выгрузить ai\n" +
      "стоп ai"
    );
  } else if (["подключить", "connect"].includes(command)) {
    await connectPhone();
  } else if (["gpu", "проверка gpu"].includes(command)) {
    await checkGPU();
  } else if (["stop gpu", "остановить gpu"].includes(command)) {
    await stopGPU();
  } else if (["память", "memory"].includes(command)) {
    checkMemory();
  } else if (["проверка ai", "check ai"].includes(command)) {
    await checkAI();
  } else if (["загрузить ai", "load ai"].includes(command)) {
    await loadAI();
  } else if (["выгрузить ai", "unload ai"].includes(command)) {
    await unloadAI();
  } else if (["стоп ai", "stop ai"].includes(command)) {
    await stopAI();
  } else {
    message("Неизвестная команда. Напиши «помощь».");
  }
}

// Подключение кнопок
function bindButton(element, handler) {
  if (!element) {
    message("Не найдена кнопка для обработчика.", "error");
    return;
  }

  element.addEventListener("click", () => {
    Promise.resolve(handler()).catch(error => showError(error));
  });
}

// Запуск приложения
function initialize() {
  message(`PHONE CONTROL ${APP_VERSION} запущен.`, "success");
  message("Система управления подключена.", "system");
  message("Ожидаю команд...");

  bindButton(ui.connect, connectPhone);
  bindButton(ui.loadAI, loadAI);
  bindButton(ui.unloadAI, unloadAI);
  bindButton(ui.stopAI, stopAI);
  bindButton(ui.checkAI, checkAI);
  bindButton(ui.memory, checkMemory);
  bindButton(ui.gpu, checkGPU);
  bindButton(ui.stopGPU, stopGPU);
  bindButton(ui.send, sendMessage);

  if (ui.command) {
    ui.command.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        event.preventDefault();
        sendMessage();
      }
    });
  }

  setStatus("PHONE CONTROL готов");
  message("Все обработчики кнопок подключены.", "success");
}

window.addEventListener("error", event => {
  message(`JavaScript: ${event.message}`, "error");
});

window.addEventListener("unhandledrejection", event => {
  message(`Асинхронная ошибка: ${event.reason?.message || event.reason}`, "error");
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialize, { once: true });
} else {
  initialize();
}
