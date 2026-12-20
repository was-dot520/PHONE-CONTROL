
const APP_VERSION = "2.2.1";
const GPU_TEST_VERSION = "4.5.1";

const AI_MODULE = "./ai_model.js?v=2";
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
let gpuRunning = false;

// ================================
// СООБЩЕНИЯ
// ================================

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
  const message =
    error?.message || String(error);

  addMessage("❌ " + prefix + ": " + message, "error");
  setStatus("Ошибка");

  console.error(prefix, error);
}

// ================================
// ПОДКЛЮЧЕНИЕ МОДУЛЕЙ
// ================================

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

  gpuModule = module;

  addMessage("✓ GPU-модуль подключён.");

  if (module.GPU_TEST_VERSION) {
    addMessage("Версия GPU-модуля: " + module.GPU_TEST_VERSION);

    if (module.GPU_TEST_VERSION !== GPU_TEST_VERSION) {
      addMessage("⚠️ Версия GPU-модуля отличается от ожидаемой.");
    }
  } else {
    addMessage("ℹ️ Версия модуля пока не экспортируется.");
  }

  return gpuModule;
}

async function getAI() {
  if (aiModule) return aiModule;

  addMessage("⚙️ Подключаю AI-модуль...");

  aiModule = await import(AI_MODULE);

  addMessage("✓ AI-модуль подключён.");

  return aiModule;
}

// ================================
// ПОДКЛЮЧЕНИЕ СИСТЕМЫ
// ================================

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

// ================================
// GPU TEST 4.5.1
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
      throw new Error("GPU-модуль вернул некорректный результат.");
    }

    addMessage("================================");
    addMessage("GPU TEST " + GPU_TEST_VERSION + " — ОТЧЁТ");

    addMessage(
      "Статус: " +
      (result.success ? "✓ УСПЕШНО" : "❌ НЕ ПРОЙДЕН")
    );

    const levels = Array.isArray(result.levels)
      ? result.levels
      : [];

    const passed = levels.filter(level => level.success).length;

    addMessage("Пройдено проверок: " + passed + "/6");

    if (levels.length > 0) {
      addMessage("");
      addMessage("РЕЗУЛЬТАТЫ ЭТАПОВ:");

      for (const level of levels) {
        const average = Number(level.averageTime);
        const error = Number(level.maxError);

        addMessage(
          (level.success ? "✓ " : "❌ ") +
          level.stage +
          " | Размер: " +
          level.size +
          " | Среднее: " +
          (Number.isFinite(average) ? average.toFixed(2) : "—") +
          " ms | Ошибка: " +
          (Number.isFinite(error) ? error.toFixed(6) : "—") +
          " | Повторы: " +
          level.completedRuns +
          "/3"
        );
      }
    } else {
      addMessage("⚠️ Подробные результаты отсутствуют.");
    }

    addMessage("");

    if (result.report) {
      addMessage(result.report);
    }

    const totalTime = Number(result.totalTime);

    addMessage(
      "Общее время: " +
      (Number.isFinite(totalTime) ? totalTime.toFixed(2) : "—") +
      " ms"
    );

    if (result.stopped) {
      addMessage("⚠️ Тест был остановлен.");
    }

    if (result.error) {
      addMessage("❌ " + result.error, "error");
    }

    addMessage("================================");

    if (result.success) {
      addMessage("✓ GPU TEST завершён успешно.");
      setStatus("GPU TEST пройден.");
    } else if (result.stopped) {
      addMessage("⚠️ Проверка GPU остановлена.");
      setStatus("GPU TEST остановлен.");
    } else {
      addMessage("❌ GPU TEST не пройден.");
      setStatus("Проверка GPU завершена с ошибками.");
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

// ================================
// ОСТАНОВКА GPU
// ================================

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

    addMessage("⚠️ Загрузка модели может быть заблокирована настройками безопасности.");

    const result = await ai.loadModel();

    addMessage(
      result?.message ||
      "Команда загрузки передана AI-модулю."
    );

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
      result?.message ||
      "Команда выгрузки передана."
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
      result?.message ||
      "Команда остановки передана."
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
      result?.message ||
      JSON.stringify(result)
    );

  } catch (error) {
    showError(error, "Проверка ИИ");
  }
}

// ================================
// ПАМЯТЬ
// ================================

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
    addMessage("Браузер не сообщает navigator.deviceMemory.");
  }

  if (performance.memory) {
    const used =
      performance.memory.usedJSHeapSize / 1024 / 1024;

    const total =
      performance.memory.totalJSHeapSize / 1024 / 1024;

    const limit =
      performance.memory.jsHeapSizeLimit / 1024 / 1024;

    addMessage("Используется JS Heap: " + used.toFixed(1) + " MB");
    addMessage("Выделено JS Heap: " + total.toFixed(1) + " MB");
    addMessage("Лимит JS Heap: " + limit.toFixed(1) + " MB");

  } else {
    addMessage("Подробная статистика JS Heap недоступна.");
  }

  addMessage("ℹ️ Эти показатели не являются точным измерением свободной RAM.");
}

// ================================
// ЧАТ
// ================================

async function sendMessage() {
  const input = elements.messageInput;

  if (!input) {
    addMessage("❌ Поле ввода не найдено.");
    return;
  }

  const message = input.value.trim();

  if (!message) return;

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
    return;
  }

  addMessage(
    "ℹ️ Команда принята. Для ответа Лары необходима доступная и загруженная ИИ-модель."
  );
}

// ================================
// ОБРАБОТЧИКИ КНОПОК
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

// ================================
// ИНИЦИАЛИЗАЦИЯ
// ================================

function initialize() {
  addMessage("✓ PHONE CONTROL " + APP_VERSION + " запущен.");
  addMessage("⚙️ Система управления подключена.");
  addMessage("Ожидаю команд...");

  registerButton("connectButton", connectSystem, "Подключение");
  registerButton("loadAIButton", loadAI, "Загрузка ИИ");
  registerButton("unloadAIButton", unloadAI, "Выгрузка ИИ");
  registerButton("stopAIButton", stopAI, "Остановка ИИ");
  registerButton("checkAIButton", checkAI, "Проверка ИИ");
  registerButton("memoryButton", checkMemory, "Память");
  registerButton("gpuButton", checkGPU, "GPU");
  registerButton("stopGPUButton", stopGPU, "Остановка GPU");
  registerButton("sendButton", sendMessage, "Отправка сообщения");

  if (elements.messageInput) {
    elements.messageInput.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        event.preventDefault();
        sendMessage();
      }
    });
  } else {
    addMessage("❌ Поле messageInput не найдено.");
  }

  if (elements.stopGPUButton) {
    elements.stopGPUButton.disabled = true;
  }

  addMessage("✓ Все обработчики кнопок подключены.");
  setStatus("Готова к работе.");
}

// ================================
// ГЛОБАЛЬНЫЕ ОШИБКИ
// ================================

window.addEventListener("error", event => {
  console.error(
    "[GLOBAL ERROR]",
    event.error || event.message
  );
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
