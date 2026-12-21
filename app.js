
const APP_VERSION = "2.3.0";
const GPU_TEST_VERSION = "4.5.1";

const AI_MODULE = "./ai_model.js?v=3";
const GPU_MODULE = "./gpu_test.js?v=451";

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
let aiGenerating = false;
let gpuRunning = false;

// ========================================
// ЖУРНАЛ И СТАТУС
// ========================================

function addMessage(message, type = "system") {
  if (!elements.chat) {
    console.log("[PHONE CONTROL]", message);
    return;
  }

  const item = document.createElement("div");

  item.className = "message " + type;
  item.textContent = String(message);

  elements.chat.appendChild(item);
  elements.chat.scrollTop = elements.chat.scrollHeight;
}

function setStatus(message) {
  if (elements.status) {
    elements.status.textContent = message;
  }

  console.log("[STATUS]", message);
}

function showError(error, prefix = "Ошибка") {
  const message = error?.message || String(error);

  addMessage("❌ " + prefix + ": " + message, "error");
  setStatus("Ошибка");

  console.error(prefix, error);
}

// ========================================
// ПОДКЛЮЧЕНИЕ AI
// ========================================

async function getAI() {
  if (aiModule) return aiModule;

  addMessage("⚙️ Подключаю AI-модуль...");

  const module = await import(AI_MODULE);

  const requiredFunctions = [
    "setProgressCallback",
    "loadModel",
    "askAI",
    "stopGeneration",
    "unloadModel",
    "isModelLoaded",
    "checkModel"
  ];

  const missing = requiredFunctions.filter(
    name => typeof module[name] !== "function"
  );

  if (missing.length > 0) {
    throw new Error(
      "Отсутствуют функции: " + missing.join(", ")
    );
  }

  aiModule = module;

  aiModule.setProgressCallback(data => {
    const progress =
      typeof data.progress === "number"
        ? " (" + data.progress + "%)"
        : "";

    addMessage(
      "⚙️ " + data.status + progress
    );
  });

  addMessage("✓ AI-модуль подключён.");

  return aiModule;
}

// ========================================
// ПОДКЛЮЧЕНИЕ GPU
// ========================================

async function getGPU() {
  if (gpuModule) return gpuModule;

  addMessage("⚙️ Подключаю GPU-модуль...");

  const module = await import(GPU_MODULE);

  const runTest = module.testGPU || module.default;

  if (typeof runTest !== "function") {
    throw new Error("Функция testGPU() не найдена.");
  }

  if (typeof module.stopTest !== "function") {
    throw new Error("Функция stopTest() не найдена.");
  }

  if (module.GPU_TEST_VERSION !== GPU_TEST_VERSION) {
    throw new Error(
      "Несовпадение версии GPU-модуля. Ожидается " +
      GPU_TEST_VERSION
    );
  }

  gpuModule = module;

  addMessage("✓ GPU-модуль подключён.");
  addMessage("Версия GPU-модуля: " + module.GPU_TEST_VERSION);

  return gpuModule;
}

// ========================================
// ПОДКЛЮЧЕНИЕ СИСТЕМЫ
// ========================================

async function connectSystem() {
  try {
    addMessage("⚙️ Проверяю систему...");

    if (navigator.gpu) {
      addMessage("✓ WebGPU API обнаружен.");
    } else {
      addMessage("⚠️ WebGPU API недоступен.");
    }

    addMessage("✓ Система управления подключена.");

    setStatus("Система подключена.");

  } catch (error) {
    showError(error, "Подключение");
  }
}

// ========================================
// ПРОВЕРКА AI-МОДУЛЯ
// ========================================

async function checkAI() {
  try {
    addMessage("⚙️ Проверяю AI-модуль...");

    setStatus("Проверка AI-модуля...");

    const ai = await getAI();

    const result = ai.checkModel();

    if (!result || typeof result !== "object") {
      throw new Error(
        "AI-модуль вернул некорректный результат."
      );
    }

    addMessage("================================");
    addMessage("ПРОВЕРКА AI-МОДУЛЯ");

    if (Array.isArray(result.checks)) {
      for (const check of result.checks) {
        addMessage(
          (check.success ? "✓ " : "❌ ") +
          check.name
        );
      }
    }

    addMessage(
      result.message || "Проверка завершена."
    );

    addMessage(
      "Модель загружена: " +
      (result.modelLoaded ? "Да" : "Нет")
    );

    addMessage(
      "Устройство: " + result.device
    );

    addMessage(
      "Формат: " + result.dtype
    );

    addMessage(
      "Загрузка разрешена: " +
      (result.modelLoadingAllowed ? "Да" : "Нет")
    );

    addMessage("================================");

    setStatus(
      result.success
        ? "AI-модуль проверен."
        : "В AI-модуле обнаружены проблемы."
    );

  } catch (error) {
    showError(error, "Проверка ИИ");
  }
}

// ========================================
// ЗАГРУЗКА AI
// ========================================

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

    addMessage("⚙️ Передаю команду загрузки...");

    const result = await ai.loadModel();

    addMessage(
      result?.message ||
      "✓ Команда загрузки выполнена."
    );

  } catch (error) {
    showError(error, "Загрузка ИИ");

  } finally {
    aiLoading = false;
  }
}

// ========================================
// ВЫГРУЗКА AI
// ========================================

async function unloadAI() {
  try {
    const ai = await getAI();

    const result = await ai.unloadModel();

    addMessage(
      result?.message ||
      "✓ Команда выгрузки выполнена."
    );

    setStatus("Выгрузка завершена.");

  } catch (error) {
    showError(error, "Выгрузка ИИ");
  }
}

// ========================================
// ОСТАНОВКА AI
// ========================================

async function stopAI() {
  try {
    const ai = await getAI();

    ai.stopGeneration();

    addMessage("⚙️ Запрошена остановка генерации.");

  } catch (error) {
    showError(error, "Остановка ИИ");
  }
}

// ========================================
// GPU TEST 4.5.1
// ========================================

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
    addMessage("⚙️ Запускаю GPU TEST " + GPU_TEST_VERSION + "...");

    setStatus("Выполняется проверка GPU...");

    const gpu = await getGPU();

    if (elements.stopGPUButton) {
      elements.stopGPUButton.disabled = false;
    }

    addMessage("⚙️ Начинаю проверку GPU...");

    const runTest = gpu.testGPU || gpu.default;

    const result = await runTest();

    if (!result || typeof result !== "object") {
      throw new Error(
        "GPU-модуль вернул некорректный результат."
      );
    }

    const levels = Array.isArray(result.levels)
      ? result.levels
      : [];

    const passed = levels.filter(
      level => level.success
    ).length;

    addMessage("================================");
    addMessage("GPU TEST " + GPU_TEST_VERSION + " — ОТЧЁТ");

    addMessage(
      "Статус: " +
      (result.success ? "✓ УСПЕШНО" : "❌ НЕ ПРОЙДЕН")
    );

    addMessage(
      "Пройдено проверок: " + passed + "/6"
    );

    for (const level of levels) {
      const average = Number(level.averageTime);
      const error = Number(level.maxError);

      addMessage(
        (level.success ? "✓ " : "❌ ") +
        level.stage +
        " | Размер: " +
        level.size +
        " | Среднее: " +
        (Number.isFinite(average)
          ? average.toFixed(2)
          : "—") +
        " ms | Ошибка: " +
        (Number.isFinite(error)
          ? error.toFixed(6)
          : "—") +
        " | Повторы: " +
        level.completedRuns +
        "/3"
      );
    }

    if (result.report) {
      addMessage(result.report);
    }

    const totalTime = Number(result.totalTime);

    addMessage(
      "Общее время: " +
      (Number.isFinite(totalTime)
        ? totalTime.toFixed(2)
        : "—") +
      " ms"
    );

    if (result.stopped) {
      addMessage("⚠️ Тест остановлен.");
    }

    if (result.error) {
      addMessage("❌ " + result.error, "error");
    }

    addMessage("================================");

    if (result.success) {
      addMessage("✓ GPU TEST завершён успешно.");
      setStatus("GPU TEST пройден.");
    } else if (result.stopped) {
      addMessage("⚠️ GPU TEST остановлен.");
      setStatus("GPU TEST остановлен.");
    } else {
      addMessage("❌ GPU TEST не пройден.");
      setStatus("GPU TEST завершён с ошибками.");
    }

  } catch (error) {
    showError(error, "ОШИБКА GPU");

  } finally {
    gpuRunning = false;

    if (elements.gpuButton) {
      elements.gpuButton.disabled = false;
    }

    if (elements.stopGPUButton) {
      elements.stopGPUButton.disabled = true;
    }
  }
}

// ========================================
// ОСТАНОВКА GPU
// ========================================

async function stopGPU() {
  try {
    if (!gpuRunning) {
      addMessage("ℹ️ GPU TEST сейчас не выполняется.");
      return;
    }

    if (!gpuModule) {
      addMessage("⚠️ GPU-модуль ещё подключается.");
      return;
    }

    const stopped = gpuModule.stopTest();

    if (stopped) {
      addMessage("⚙️ Запрошена остановка GPU TEST.");
    } else {
      addMessage("ℹ️ Модуль не подтвердил остановку.");
    }

  } catch (error) {
    showError(error, "Остановка GPU");
  }
}

// ========================================
// ПРОВЕРКА ПАМЯТИ
// ========================================

function checkMemory() {
  addMessage("⚙️ Проверяю информацию о памяти...");

  const memory = navigator.deviceMemory;

  if (memory) {
    addMessage(
      "Оценка объёма RAM устройства: " +
      memory +
      " GB."
    );
  } else {
    addMessage(
      "Браузер не сообщает navigator.deviceMemory."
    );
  }

  if (performance.memory) {
    const used =
      performance.memory.usedJSHeapSize /
      1024 / 1024;

    const total =
      performance.memory.totalJSHeapSize /
      1024 / 1024;

    const limit =
      performance.memory.jsHeapSizeLimit /
      1024 / 1024;

    addMessage(
      "Используется JS Heap: " +
      used.toFixed(1) + " MB"
    );

    addMessage(
      "Выделено JS Heap: " +
      total.toFixed(1) + " MB"
    );

    addMessage(
      "Лимит JS Heap: " +
      limit.toFixed(1) + " MB"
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

// ========================================
// ЧАТ С ЛАРОЙ
// ========================================

async function sendMessage() {
  const input = elements.messageInput;

  if (!input) {
    addMessage("❌ Поле ввода не найдено.");
    return;
  }

  const message = input.value.trim();

  if (!message) return;

  if (aiGenerating) {
    addMessage("⚠️ Дождись завершения предыдущего ответа.");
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
    addMessage("GPU TEST: " + GPU_TEST_VERSION);
    addMessage("GPU выполняется: " + (gpuRunning ? "Да" : "Нет"));
    addMessage("ИИ загружается: " + (aiLoading ? "Да" : "Нет"));
    return;
  }

  try {
    const ai = await getAI();

    if (!ai.isModelLoaded()) {
      addMessage(
        "⚠️ Модель пока не загружена. Ответить сейчас невозможно."
      );
      return;
    }

    aiGenerating = true;

    setStatus("Лара формирует ответ...");

    const answer = await ai.askAI(message);

    addMessage("Лара: " + answer, "assistant");

    setStatus("Готова к работе.");

  } catch (error) {
    showError(error, "Ответ ИИ");

  } finally {
    aiGenerating = false;
  }
}

// ========================================
// ОБРАБОТЧИКИ КНОПОК
// ========================================

function registerButton(id, callback, name) {
  const button = elements[id];

  if (!button) {
    addMessage("⚠️ Кнопка " + id + " не найдена.");
    console.warn(
      "[PHONE CONTROL] Не найдена кнопка:",
      id
    );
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

// ========================================
// ИНИЦИАЛИЗАЦИЯ
// ========================================

function initialize() {
  addMessage(
    "✓ PHONE CONTROL " + APP_VERSION + " запущен."
  );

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
    elements.messageInput.addEventListener(
      "keydown",
      event => {
        if (event.key === "Enter") {
          event.preventDefault();
          sendMessage();
        }
      }
    );
  } else {
    addMessage("❌ Поле messageInput не найдено.");
  }

  if (elements.stopGPUButton) {
    elements.stopGPUButton.disabled = true;
  }

  addMessage("✓ Все обработчики кнопок подключены.");

  setStatus("Готова к работе.");
}

// ========================================
// ГЛОБАЛЬНЫЕ ОШИБКИ
// ========================================

window.addEventListener("error", event => {
  console.error(
    "[GLOBAL ERROR]",
    event.error || event.message
  );
});

window.addEventListener(
  "unhandledrejection",
  event => {
    console.error(
      "[UNHANDLED PROMISE]",
      event.reason
    );
  }
);

// ========================================
// ЗАПУСК
// ========================================

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initialize
  );
} else {
  initialize();
}
