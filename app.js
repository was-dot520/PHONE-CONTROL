
const APP_VERSION = "2.3.1";
const GPU_TEST_VERSION = "4.5.1";

const AI_MODULE = "./ai_model.js?v=4";
const GPU_MODULE = "./gpu_test.js?v=451";

let aiModule = null;
let gpuModule = null;
let gpuRunning = false;

// ========================================
// DOM
// ========================================

const statusElement = document.getElementById("status");
const chatElement = document.getElementById("chat");
const messageInput = document.getElementById("messageInput");

const loadingPanel = document.getElementById("loadingPanel");
const loadingStage = document.getElementById("loadingStage");
const loadingPercent = document.getElementById("loadingPercent");
const loadingFill = document.getElementById("loadingFill");

const connectButton = document.getElementById("connectButton");
const loadAIButton = document.getElementById("loadAIButton");
const unloadAIButton = document.getElementById("unloadAIButton");
const stopAIButton = document.getElementById("stopAIButton");
const checkAIButton = document.getElementById("checkAIButton");
const memoryButton = document.getElementById("memoryButton");
const gpuButton = document.getElementById("gpuButton");
const stopGPUButton = document.getElementById("stopGPUButton");
const sendButton = document.getElementById("sendButton");

// ========================================
// LOGGING
// ========================================

function log(message) {
  const item = document.createElement("div");

  item.className = "message";
  item.textContent = String(message);

  chatElement.appendChild(item);
  chatElement.scrollTop = chatElement.scrollHeight;
}

function setStatus(message) {
  statusElement.textContent = "● " + message;
}

function setLoading(stage, percent = null) {
  loadingPanel.style.display = "block";
  loadingStage.textContent = stage;

  if (typeof percent === "number") {
    const safePercent = Math.max(0, Math.min(100, percent));

    loadingPercent.textContent = safePercent + "%";
    loadingFill.style.width = safePercent + "%";
  } else {
    loadingPercent.textContent = "Ожидание...";
  }
}

function hideLoading() {
  loadingPanel.style.display = "none";
}

// ========================================
// BUTTON CONTROL
// ========================================

function setBusy(button, busy, text) {
  if (!button) return;

  button.disabled = busy;

  if (text) {
    button.textContent = text;
  }
}

// ========================================
// AI MODULE
// ========================================

async function getAI() {
  if (aiModule) return aiModule;

  log("⚙️ Подключаю AI-модуль...");

  const module = await import(AI_MODULE);

  const requiredFunctions = [
    "setProgressCallback",
    "loadModel",
    "askAI",
    "stopGeneration",
    "unloadModel",
    "isModelLoaded",
    "checkModel",
    "runDiagnostics"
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

  log("✓ AI-модуль подключён.");
  log("✓ Версия диагностики: " + module.AI_DIAGNOSTICS_VERSION);

  return aiModule;
}

// ========================================
// AI DIAGNOSTICS TEST 1
// ========================================

async function checkAIModule() {
  if (gpuRunning) {
    log("⚠️ Сначала дождись завершения GPU-теста.");
    return;
  }

  setBusy(checkAIButton, true, "Проверка...");

  try {
    log("================================");
    log("PHONE CONTROL — TEST 1");
    log("ARCHITECTURE + AI");
    log("================================");

    log("⚙️ Подключаю AI-модуль...");

    const ai = await getAI();

    log("⚙️ Запускаю комплексную диагностику...");

    const result = await ai.runDiagnostics();

    log("================================");
    log("ОТЧЁТ AI DIAGNOSTICS");
    log("================================");

    log("Версия: " + result.version);
    log("Всего проверок: " + result.total);
    log("Успешно: " + result.passed);
    log("Ошибок: " + result.failed);

    log("--------------------------------");

    for (const check of result.checks) {
      const symbol = check.success ? "✓" : "✗";

      log(
        symbol + " " +
        check.name +
        (check.details ? " — " + check.details : "")
      );
    }

    log("--------------------------------");

    log(
      "Модель загружена: " +
      (result.state.modelLoaded ? "Да" : "Нет")
    );

    log(
      "Загрузка выполняется: " +
      (result.state.loading ? "Да" : "Нет")
    );

    log(
      "Генерация выполняется: " +
      (result.state.generating ? "Да" : "Нет")
    );

    log(
      "Загрузка разрешена: " +
      (result.configuration.modelLoadingAllowed ? "Да" : "Нет")
    );

    log("--------------------------------");
    log("ТОКЕНИЗАТОР");

    log(
      "Отдельная проверка: " +
      (result.tokenizer.tested ? "Выполнена" : "Не выполнена")
    );

    log(result.tokenizer.reason);

    log("--------------------------------");
    log("ОГРАНИЧЕНИЯ");

    for (const limitation of result.limitations) {
      log("⚠️ " + limitation);
    }

    log("================================");

    if (result.success) {
      log("✓ TEST 1 ЗАВЕРШЁН УСПЕШНО.");
    } else {
      log("✗ TEST 1 ОБНАРУЖИЛ ПРОБЛЕМЫ.");
    }

    log(
      "Итог: " +
      result.passed + "/" + result.total
    );

    log("================================");

  } catch (error) {
    log("✗ Ошибка AI-диагностики:");
    log(error.message || error);
  } finally {
    setBusy(
      checkAIButton,
      false,
      "Проверить ИИ-модуль"
    );
  }
}

// ========================================
// AI LOADING
// ========================================

async function loadAI() {
  setBusy(loadAIButton, true);

  try {
    const ai = await getAI();

    ai.setProgressCallback(data => {
      setLoading(
        data.status,
        data.progress
      );

      log(
        "⚙️ " +
        data.status +
        (
          typeof data.progress === "number"
            ? " — " + data.progress + "%"
            : ""
        )
      );
    });

    log("⚙️ Запрашиваю загрузку модели...");

    await ai.loadModel();

    log("✓ Модель загружена.");
  } catch (error) {
    log("⚠️ Загрузка не выполнена:");
    log(error.message || error);
  } finally {
    hideLoading();
    setBusy(loadAIButton, false);
  }
}

// ========================================
// AI UNLOAD
// ========================================

async function unloadAI() {
  try {
    const ai = await getAI();

    await ai.unloadModel();

    log("✓ Команда выгрузки выполнена.");
  } catch (error) {
    log("⚠️ Ошибка выгрузки:");
    log(error.message || error);
  }
}

// ========================================
// AI STOP
// ========================================

async function stopAI() {
  try {
    const ai = await getAI();

    ai.stopGeneration();

    log("⚙️ Команда остановки отправлена.");
  } catch (error) {
    log("⚠️ Ошибка остановки:");
    log(error.message || error);
  }
}

// ========================================
// MEMORY TEST
// ========================================

function checkMemory() {
  log("================================");
  log("ПРОВЕРКА ПАМЯТИ");
  log("================================");

  if (typeof navigator.deviceMemory === "number") {
    log(
      "Оценка RAM устройства: " +
      navigator.deviceMemory + " GB"
    );
  } else {
    log("⚠️ Оценка RAM недоступна.");
  }

  if (
    performance.memory &&
    typeof performance.memory.usedJSHeapSize === "number"
  ) {
    const memory = performance.memory;

    log(
      "Используется JS Heap: " +
      (memory.usedJSHeapSize / 1048576).toFixed(2) +
      " MB"
    );

    log(
      "Лимит JS Heap: " +
      (memory.jsHeapSizeLimit / 1048576).toFixed(2) +
      " MB"
    );

    log(
      "Выделено JS Heap: " +
      (memory.totalJSHeapSize / 1048576).toFixed(2) +
      " MB"
    );
  } else {
    log("⚠️ Статистика JS Heap недоступна.");
  }

  if (navigator.storage?.estimate) {
    navigator.storage.estimate()
      .then(data => {
        log(
          "Использовано хранилища: " +
          (
            (data.usage || 0) /
            1048576
          ).toFixed(2) +
          " MB"
        );

        if (typeof data.quota === "number") {
          log(
            "Доступная квота хранилища: " +
            (
              data.quota /
              1048576
            ).toFixed(2) +
            " MB"
          );
        }
      })
      .catch(() => {
        log("⚠️ Не удалось получить данные хранилища.");
      });
  } else {
    log("⚠️ Storage API недоступен.");
  }

  log("================================");
}

// ========================================
// GPU MODULE
// ========================================

async function getGPU() {
  if (gpuModule) return gpuModule;

  log("⚙️ Подключаю GPU-модуль...");

  const module = await import(GPU_MODULE);

  if (typeof module.testGPU !== "function") {
    throw new Error("Функция testGPU не найдена.");
  }

  if (typeof module.stopTest !== "function") {
    throw new Error("Функция stopTest не найдена.");
  }

  if (module.GPU_TEST_VERSION !== GPU_TEST_VERSION) {
    throw new Error(
      "Версия GPU-модуля не совпадает. Ожидается " +
      GPU_TEST_VERSION
    );
  }

  gpuModule = module;

  log("✓ GPU-модуль подключён.");
  log("✓ Версия GPU: " + module.GPU_TEST_VERSION);

  return gpuModule;
}

// ========================================
// GPU TEST
// ========================================

async function checkGPU() {
  if (gpuRunning) {
    log("⚠️ GPU-тест уже выполняется.");
    return;
  }

  gpuRunning = true;

  setBusy(gpuButton, true);
  setBusy(stopGPUButton, false);

  try {
    log("================================");
    log("ЗАПУСК GPU TEST");
    log("================================");

    const gpu = await getGPU();

    log("⚙️ Начинаю проверку GPU...");

    const result = await gpu.testGPU(message => {
      log(message);
    });

    log("================================");
    log("GPU TEST — ОТЧЁТ");
    log("================================");

    log(
      "Статус: " +
      (result.success ? "УСПЕШНО" : "ОШИБКА")
    );

    if (result.report) {
      log(result.report);
    }

    if (result.levels) {
      log("УРОВНИ ПРОВЕРКИ:");

      for (const level of result.levels) {
        log(
          typeof level === "string"
            ? level
            : JSON.stringify(level)
        );
      }
    }

    log("Общее время: " + result.totalTime + " ms");

    if (result.stopped) {
      log("⚠️ Тест был остановлен.");
    }

    if (result.error) {
      log("Ошибка: " + result.error);
    }

    log("================================");

  } catch (error) {
    log("✗ Ошибка GPU:");
    log(error.message || error);
  } finally {
    gpuRunning = false;

    setBusy(gpuButton, false);
    setBusy(stopGPUButton, true);
  }
}

// ========================================
// STOP GPU
// ========================================

async function stopGPU() {
  try {
    if (!gpuModule) {
      log("⚠️ GPU-модуль ещё не подключён.");
      return;
    }

    gpuModule.stopTest();

    log("⚙️ Запрошена остановка GPU-теста.");
  } catch (error) {
    log("⚠️ Ошибка остановки GPU:");
    log(error.message || error);
  }
}

// ========================================
// PHONE CONNECTION
// ========================================

function connectPhone() {
  setStatus("Система управления подключена");

  log("✓ Система управления подключена.");
  log("⚠️ Реальное управление экраном телефона пока не подключено.");
}

// ========================================
// COMMAND PROCESSING
// ========================================

async function sendMessage() {
  const message = messageInput.value.trim();

  if (!message) return;

  messageInput.value = "";

  log("Вы: " + message);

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
    try {
      const ai = await getAI();

      log(
        "Модель загружена: " +
        (ai.isModelLoaded() ? "Да" : "Нет")
      );
    } catch (error) {
      log("⚠️ " + error.message);
    }

    return;
  }

  try {
    const ai = await getAI();

    if (!ai.isModelLoaded()) {
      log("⚠️ Модель не загружена.");
      return;
    }

    log("⚙️ Генерирую ответ...");

    const answer = await ai.askAI(message);

    log("Лара: " + answer);

  } catch (error) {
    log("⚠️ Ошибка AI:");
    log(error.message || error);
  }
}

// ========================================
// INITIALIZATION
// ========================================

function registerButton(button, callback) {
  if (!button) {
    log("⚠️ Не найдена одна из кнопок.");
    return;
  }

  button.addEventListener("click", callback);
}

function initialize() {
  log("✓ PHONE CONTROL " + APP_VERSION + " запущен.");

  log("⚙️ Система управления подключена.");
  log("Ожидаю команд...");

  registerButton(connectButton, connectPhone);
  registerButton(loadAIButton, loadAI);
  registerButton(unloadAIButton, unloadAI);
  registerButton(stopAIButton, stopAI);
  registerButton(checkAIButton, checkAIModule);
  registerButton(memoryButton, checkMemory);
  registerButton(gpuButton, checkGPU);
  registerButton(stopGPUButton, stopGPU);
  registerButton(sendButton, sendMessage);

  if (messageInput) {
    messageInput.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        sendMessage();
      }
    });
  }

  log("✓ Все обработчики кнопок подключены.");
  log("✓ Диагностика AI: " + APP_VERSION);
  log("✓ GPU-модуль: " + GPU_TEST_VERSION);
  log("⚠️ Загрузка нейросети остаётся заблокированной.");
}

// ========================================
// GLOBAL ERRORS
// ========================================

window.addEventListener("error", event => {
  log("✗ Ошибка приложения: " + event.message);
});

window.addEventListener("unhandledrejection", event => {
  log(
    "✗ Необработанная ошибка: " +
    (
      event.reason?.message ||
      event.reason ||
      "Неизвестная ошибка"
    )
  );
});

initialize();
