
const APP_VERSION = "2.2.0";

const AI_MODULE = "./ai_model.js?v=2";
const GPU_MODULE = "./gpu_test.js?v=8";

const elements = {
  connectButton: document.getElementById("connectButton"),
  loadAIButton: document.getElementById("loadAIButton"),
  unloadAIButton: document.getElementById("unloadAIButton"),
  stopAIButton: document.getElementById("stopAIButton"),
  checkAIButton: document.getElementById("checkAIButton"),
  memoryButton: document.getElementById("memoryButton"),
  gpuButton: document.getElementById("gpuButton"),
  stopGPUButton: document.getElementById("stopGPUButton"),
  sendButton: document.getElementById("sendButton"),
  messageInput: document.getElementById("messageInput"),
  chat: document.getElementById("chat"),
  status: document.getElementById("status")
};

let aiModule = null;
let gpuModule = null;

let aiLoading = false;
let gpuRunning = false;

function getElement(id) {
  return document.getElementById(id);
}

function addMessage(message, type = "system") {
  const chat = elements.chat;

  if (!chat) {
    console.log("[PHONE CONTROL]", message);
    return;
  }

  const item = document.createElement("div");

  item.className = "message " + type;
  item.textContent = String(message);

  chat.appendChild(item);
  chat.scrollTop = chat.scrollHeight;
}

function setStatus(message) {
  if (elements.status) {
    elements.status.textContent = message;
  }

  console.log("[STATUS]", message);
}

function showError(error, prefix = "Ошибка") {
  const message =
    error && error.message
      ? error.message
      : String(error);

  addMessage("❌ " + prefix + ": " + message, "error");
  setStatus("Ошибка");

  console.error(prefix, error);
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ================================
// ПОДКЛЮЧЕНИЕ МОДУЛЕЙ
// ================================

async function getGPU() {
  if (gpuModule) {
    return gpuModule;
  }

  addMessage("⚙️ Подключаю GPU-модуль...");

  gpuModule = await import(GPU_MODULE);

  if (typeof gpuModule.default !== "function") {
    throw new Error("В GPU-модуле отсутствует testGPU().");
  }

  addMessage("✓ GPU-модуль подключён.");

  return gpuModule;
}

async function getAI() {
  if (aiModule) {
    return aiModule;
  }

  addMessage("⚙️ Подключаю AI-модуль...");

  aiModule = await import(AI_MODULE);

  addMessage("✓ AI-модуль подключён.");

  return aiModule;
}

// ================================
// СИСТЕМА
// ================================

async function connectSystem() {
  try {
    addMessage("⚙️ Проверяю систему...");

    if (!navigator.gpu) {
      addMessage("⚠️ WebGPU API недоступен.");
    } else {
      addMessage("✓ WebGPU API обнаружен.");
    }

    addMessage("✓ Система управления подключена.");
    setStatus("Система подключена.");

  } catch (error) {
    showError(error, "Подключение");
  }
}

// ================================
// GPU TEST 3.1
// ================================

async function checkGPU() {
  if (gpuRunning) {
    addMessage("⚠️ GPU TEST уже выполняется.");
    return;
  }

  gpuRunning = true;

  if (elements.gpuButton) {
    elements.gpuButton.disabled = true;
  }

  try {
    addMessage("⚙️ Запускаю GPU TEST 3.1...");
    setStatus("Выполняется проверка GPU...");

    const gpu = await getGPU();

    addMessage("⚙️ Начинаю проверку GPU...");

    const result = await gpu.default();

    if (!result) {
      throw new Error("GPU-модуль не вернул результат.");
    }

    addMessage("================================");

    addMessage(
      "GPU TEST " + result.version + " — ОТЧЁТ"
    );

    addMessage(
      "Статус: " +
      (result.success ? "✓ УСПЕШНО" : "❌ НЕ ПРОЙДЕН")
    );

    addMessage(
      "Пройдено уровней: " +
      result.levelsPassed +
      "/" +
      result.levelsTotal
    );

    if (Array.isArray(result.successfulLevels)) {
      for (const level of result.successfulLevels) {
        addMessage(
          "✓ Размер " +
          level.size +
          " | Среднее: " +
          Number(level.average).toFixed(2) +
          " ms | Лучшее: " +
          Number(level.best).toFixed(2) +
          " ms | Худшее: " +
          Number(level.worst).toFixed(2) +
          " ms"
        );
      }
    }

    addMessage(
      "Итерации стабильности: " +
      result.stabilityIterations
    );

    addMessage(
      "Среднее время GPU: " +
      result.averageGpuTimeMs +
      " ms"
    );

    addMessage(
      "Общее время теста: " +
      result.totalTimeMs +
      " ms"
    );

    if (result.stopped) {
      addMessage("⚠️ Тест был остановлен.");
    }

    if (Array.isArray(result.errors)) {
      for (const error of result.errors) {
        addMessage("❌ " + error, "error");
      }
    }

    addMessage("================================");

    if (result.success) {
      addMessage("✓ GPU TEST 3.1 успешно завершён.");
      setStatus("GPU работает.");
    } else {
      addMessage("⚠️ GPU TEST завершился без полного успеха.");
      setStatus("Проверка завершена с замечаниями.");
    }

  } catch (error) {
    showError(error, "ОШИБКА GPU");

  } finally {
    gpuRunning = false;

    if (elements.gpuButton) {
      elements.gpuButton.disabled = false;
    }
  }
}

async function stopGPU() {
  try {
    if (!gpuModule) {
      addMessage("⚠️ GPU-модуль ещё не подключён.");
      return;
    }

    if (typeof gpuModule.stopTest !== "function") {
      addMessage("⚠️ Функция остановки не найдена.");
      return;
    }

    const result = gpuModule.stopTest();

    addMessage(
      result.message || "Команда остановки отправлена."
    );

  } catch (error) {
    showError(error, "Остановка GPU");
  }
}

// ================================
// AI УПРАВЛЕНИЕ
// ================================

async function loadAI() {
  if (aiLoading) {
    addMessage("⚠️ ИИ уже загружается.");
    return;
  }

  aiLoading = true;

  try {
    addMessage("⚙️ Проверяю возможность загрузки ИИ...");

    const ai = await getAI();

    if (typeof ai.loadModel !== "function") {
      throw new Error("Функция loadModel() не найдена.");
    }

    addMessage(
      "⚠️ Загрузка модели может быть заблокирована настройками безопасности."
    );

    const result = await ai.loadModel();

    if (result && result.message) {
      addMessage(result.message);
    } else {
      addMessage("Команда загрузки передана AI-модулю.");
    }

  } catch (error) {
    showError(error, "Загрузка ИИ");

  } finally {
    aiLoading = false;
  }
}

async function unloadAI() {
  try {
    const ai = await getAI();

    if (typeof ai.unloadModel !== "function") {
      addMessage("⚠️ Функция выгрузки модели не найдена.");
      return;
    }

    const result = await ai.unloadModel();

    addMessage(
      result && result.message
        ? result.message
        : "Команда выгрузки передана."
    );

  } catch (error) {
    showError(error, "Выгрузка ИИ");
  }
}

async function stopAI() {
  try {
    const ai = await getAI();

    if (typeof ai.stopGeneration !== "function") {
      addMessage("⚠️ Функция остановки генерации не найдена.");
      return;
    }

    const result = await ai.stopGeneration();

    addMessage(
      result && result.message
        ? result.message
        : "Команда остановки передана."
    );

  } catch (error) {
    showError(error, "Остановка ИИ");
  }
}

async function checkAI() {
  try {
    const ai = await getAI();

    if (typeof ai.checkModel !== "function") {
      addMessage("⚠️ Функция проверки модели не найдена.");
      return;
    }

    const result = await ai.checkModel();

    addMessage(
      result && result.message
        ? result.message
        : JSON.stringify(result)
    );

  } catch (error) {
    showError(error, "Проверка ИИ");
  }
}

// ================================
// ПАМЯТЬ УСТРОЙСТВА
// ================================

function checkMemory() {
  addMessage("⚙️ Проверяю доступную информацию о памяти...");

  const memory = navigator.deviceMemory;

  if (memory) {
    addMessage(
      "Оценка объёма RAM устройства: " +
      memory +
      " GB."
    );
  } else {
    addMessage("Браузер не сообщает navigator.deviceMemory.");
  }

  if (performance.memory) {
    const used =
      performance.memory.usedJSHeapSize / 1024 / 1024;

    const total =
      performance.memory.totalJSHeapSize / 1024 / 1024;

    const limit =
      performance.memory.jsHeapSizeLimit / 1024 / 1024;

    addMessage(
      "Используется JS Heap: " +
      used.toFixed(1) +
      " MB"
    );

    addMessage(
      "Выделено JS Heap: " +
      total.toFixed(1) +
      " MB"
    );

    addMessage(
      "Лимит JS Heap: " +
      limit.toFixed(1) +
      " MB"
    );
  } else {
    addMessage(
      "Подробная статистика JS Heap недоступна."
    );
  }

  addMessage(
    "ℹ️ Эти показатели не являются точным измерением свободной RAM."
  );
}

// ================================
// ЧАТ
// ================================

async function sendMessage() {
  const input = elements.messageInput;

  if (!input) {
    addMessage("Поле ввода не найдено.");
    return;
  }

  const message = input.value.trim();

  if (!message) {
    return;
  }

  addMessage("Вы: " + message, "user");

  input.value = "";

  const command = message.toLowerCase();

  if (command === "gpu") {
    await checkGPU();
    return;
  }

  if (command === "память") {
    checkMemory();
    return;
  }

  if (command === "стоп gpu") {
    await stopGPU();
    return;
  }

  if (command === "статус") {
    addMessage("PHONE CONTROL работает.");
    addMessage("Версия: " + APP_VERSION);
    addMessage("GPU TEST: 3.1");
    return;
  }

  addMessage(
    "ℹ️ Команда принята. Для ответа Лары необходима доступная и загруженная ИИ-модель."
  );
}

// ================================
// ОБРАБОТЧИКИ
// ================================

function registerButton(id, callback, name) {
  const button = elements[id];

  if (!button) {
    addMessage("⚠️ Кнопка " + id + " не найдена.");
    console.warn("[PHONE CONTROL] Не найдена кнопка:", id);
    return;
  }

  button.addEventListener("click", async () => {
    try {
      await callback();
    } catch (error) {
      showError(error, name || id);
    }
  });
}

function initialize() {
  addMessage("✓ PHONE CONTROL " + APP_VERSION + " запущен.");
  addMessage("⚙️ Система управления подключена.");
  addMessage("Ожидаю команд...");

  registerButton(
    "connectButton",
    connectSystem,
    "Подключение"
  );

  registerButton(
    "loadAIButton",
    loadAI,
    "Загрузка ИИ"
  );

  registerButton(
    "unloadAIButton",
    unloadAI,
    "Выгрузка ИИ"
  );

  registerButton(
    "stopAIButton",
    stopAI,
    "Остановка ИИ"
  );

  registerButton(
    "checkAIButton",
    checkAI,
    "Проверка ИИ"
  );

  registerButton(
    "memoryButton",
    checkMemory,
    "Память"
  );

  registerButton(
    "gpuButton",
    checkGPU,
    "GPU"
  );

  registerButton(
    "stopGPUButton",
    stopGPU,
    "Остановка GPU"
  );

  registerButton(
    "sendButton",
    sendMessage,
    "Отправка сообщения"
  );

  if (elements.messageInput) {
    elements.messageInput.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        event.preventDefault();
        sendMessage();
      }
    });
  }

  addMessage("✓ Все обработчики кнопок подключены.");
  setStatus("Готова к работе.");
}

// ================================
// ГЛОБАЛЬНЫЕ ОШИБКИ
// ================================

window.addEventListener("error", event => {
  console.error("[GLOBAL ERROR]", event.error || event.message);
});

window.addEventListener("unhandledrejection", event => {
  console.error("[UNHANDLED PROMISE]", event.reason);
});

// ================================
// ЗАПУСК
// ================================

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialize);
} else {
  initialize();
}
