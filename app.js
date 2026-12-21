
const APP_VERSION = "2.5.0";
const GPU_TEST_VERSION = "4.5.1";
const TEST_VERSION = "2.0.0";
const UI_TEST_VERSION = "1.0.0";

const AI_MODULE = "./ai_model.js?v=4";
const GPU_MODULE = "./gpu_test.js?v=451";

let aiModule = null;
let gpuModule = null;
let gpuRunning = false;
let aiDiagnosticsRunning = false;
let uiTestRunning = false;

let runtimeErrorCount = 0;
let unhandledRejectionCount = 0;

const registeredHandlers = new Map();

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
  if (!chatElement) {
    console.error("Chat element не найден:", message);
    return;
  }

  const item = document.createElement("div");

  item.className = "message";
  item.textContent = String(message);

  chatElement.appendChild(item);
  chatElement.scrollTop = chatElement.scrollHeight;
}

function setStatus(message) {
  if (!statusElement) return;

  statusElement.textContent = "● " + message;
}

function setLoading(stage, percent = null) {
  if (!loadingPanel || !loadingStage) return;

  loadingPanel.style.display = "block";
  loadingStage.textContent = stage;

  if (typeof percent === "number") {
    const safePercent = Math.max(0, Math.min(100, percent));

    if (loadingPercent) {
      loadingPercent.textContent = safePercent + "%";
    }

    if (loadingFill) {
      loadingFill.style.width = safePercent + "%";
    }
  } else if (loadingPercent) {
    loadingPercent.textContent = "Ожидание...";
  }
}

function hideLoading() {
  if (loadingPanel) {
    loadingPanel.style.display = "none";
  }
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
// EVENT REGISTRATION TRACKING
// ========================================

function trackHandler(name, element, eventName) {
  if (!element) return;

  const key = name + ":" + eventName;

  registeredHandlers.set(key, {
    name,
    eventName,
    element
  });
}

function hasRegisteredHandler(name, eventName) {
  return registeredHandlers.has(name + ":" + eventName);
}

// ========================================
// COMMAND CLASSIFICATION
// ========================================

function classifyCommand(message) {
  const command = String(message || "").trim().toLowerCase();

  if (!command) return "empty";

  if (command === "gpu" || command === "test 2") {
    return "test2";
  }

  if (command === "test 3") {
    return "test3";
  }

  if (command === "память") {
    return "memory";
  }

  if (command === "стоп gpu") {
    return "stopgpu";
  }

  if (command === "test 1" || command === "проверка ии") {
    return "test1";
  }

  if (command === "статус") {
    return "status";
  }

  return "ai";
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
// TEST 1 — ARCHITECTURE + AI
// ========================================

async function checkAIModule() {
  if (gpuRunning || aiDiagnosticsRunning || uiTestRunning) {
    log("⚠️ Сейчас выполняется другая комплексная проверка.");
    return;
  }

  aiDiagnosticsRunning = true;
  setBusy(checkAIButton, true, "Проверка...");

  try {
    log("================================");
    log("PHONE CONTROL — TEST 1");
    log("ARCHITECTURE + AI");
    log("================================");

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
      log(
        (check.success ? "✓ " : "✗ ") +
        check.name +
        (check.details ? " — " + check.details : "")
      );
    }

    log("--------------------------------");

    log("Модель загружена: " + (result.state.modelLoaded ? "Да" : "Нет"));
    log("Загрузка выполняется: " + (result.state.loading ? "Да" : "Нет"));
    log("Генерация выполняется: " + (result.state.generating ? "Да" : "Нет"));
    log("Загрузка разрешена: " + (result.configuration.modelLoadingAllowed ? "Да" : "Нет"));

    log("--------------------------------");
    log("ТОКЕНИЗАТОР");
    log("Отдельная проверка: " + (result.tokenizer.tested ? "Выполнена" : "Не выполнена"));
    log(result.tokenizer.reason);

    log("--------------------------------");
    log("ОГРАНИЧЕНИЯ");

    for (const limitation of result.limitations) {
      log("⚠️ " + limitation);
    }

    log("================================");
    log(result.success ? "✓ TEST 1 ЗАВЕРШЁН УСПЕШНО." : "✗ TEST 1 ОБНАРУЖИЛ ПРОБЛЕМЫ.");
    log("Итог: " + result.passed + "/" + result.total);
    log("================================");

  } catch (error) {
    log("✗ Ошибка AI-диагностики:");
    log(error.message || error);
  } finally {
    aiDiagnosticsRunning = false;
    setBusy(checkAIButton, false, "Проверить ИИ-модуль");
  }
}

// ========================================
// AI LOADING
// ========================================

async function loadAI() {
  if (gpuRunning || aiDiagnosticsRunning || uiTestRunning) {
    log("⚠️ Дождись завершения текущей проверки.");
    return;
  }

  setBusy(loadAIButton, true);

  try {
    const ai = await getAI();

    ai.setProgressCallback(data => {
      setLoading(data.status, data.progress);

      log(
        "⚙️ " + data.status +
        (typeof data.progress === "number" ? " — " + data.progress + "%" : "")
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
// MEMORY DIAGNOSTICS
// ========================================

async function collectMemoryInfo() {
  const info = {
    checks: [],
    values: {},
    warnings: []
  };

  function addCheck(name, success, details = "") {
    info.checks.push({ name, success, details });
  }

  if (typeof navigator.deviceMemory === "number") {
    info.values.deviceMemory = navigator.deviceMemory;

    addCheck(
      "Оценка RAM устройства",
      true,
      navigator.deviceMemory + " GB (приблизительно)"
    );
  } else {
    addCheck(
      "Оценка RAM устройства",
      false,
      "Device Memory API недоступен"
    );

    info.warnings.push("Браузер не предоставляет оценку RAM устройства.");
  }

  const heap = performance.memory;

  if (
    heap &&
    typeof heap.usedJSHeapSize === "number" &&
    typeof heap.totalJSHeapSize === "number" &&
    typeof heap.jsHeapSizeLimit === "number"
  ) {
    info.values.heap = {
      used: heap.usedJSHeapSize,
      total: heap.totalJSHeapSize,
      limit: heap.jsHeapSizeLimit
    };

    addCheck(
      "Статистика JS Heap",
      true,
      "Данные доступны"
    );
  } else {
    addCheck(
      "Статистика JS Heap",
      false,
      "performance.memory недоступен"
    );

    info.warnings.push("Браузер не предоставляет подробную статистику JS Heap.");
  }

  if (navigator.storage?.estimate) {
    try {
      const storage = await navigator.storage.estimate();

      info.values.storage = {
        usage: storage.usage,
        quota: storage.quota
      };

      addCheck(
        "Storage API",
        true,
        "Оценка хранилища получена"
      );
    } catch (error) {
      addCheck(
        "Storage API",
        false,
        error.message || "Ошибка чтения хранилища"
      );

      info.warnings.push("Не удалось получить оценку хранилища.");
    }
  } else {
    addCheck(
      "Storage API",
      false,
      "API недоступен"
    );

    info.warnings.push("Storage API недоступен.");
  }

  return info;
}

function printMemoryInfo(info) {
  log("--------------------------------");
  log("ПАМЯТЬ И ХРАНИЛИЩЕ");

  for (const check of info.checks) {
    log(
      (check.success ? "✓ " : "⚠️ ") +
      check.name +
      " — " +
      check.details
    );
  }

  if (info.values.deviceMemory !== undefined) {
    log(
      "Оценка RAM устройства: " +
      info.values.deviceMemory +
      " GB"
    );
  }

  if (info.values.heap) {
    const heap = info.values.heap;

    log("Используется JS Heap: " + (heap.used / 1048576).toFixed(2) + " MB");
    log("Выделено JS Heap: " + (heap.total / 1048576).toFixed(2) + " MB");
    log("Лимит JS Heap: " + (heap.limit / 1048576).toFixed(2) + " MB");
  }

  if (info.values.storage) {
    const storage = info.values.storage;

    if (typeof storage.usage === "number") {
      log("Использовано хранилища: " + (storage.usage / 1048576).toFixed(2) + " MB");
    }

    if (typeof storage.quota === "number") {
      log("Квота хранилища: " + (storage.quota / 1048576).toFixed(2) + " MB");
    }
  }

  for (const warning of info.warnings) {
    log("⚠️ " + warning);
  }
}

async function checkMemory() {
  log("================================");
  log("ПРОВЕРКА ПАМЯТИ");
  log("================================");

  try {
    const info = await collectMemoryInfo();
    printMemoryInfo(info);
  } catch (error) {
    log("✗ Ошибка проверки памяти:");
    log(error.message || error);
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
// WEBGPU CAPABILITY PROBE
// ========================================

async function probeWebGPU() {
  const result = {
    checks: [],
    adapter: null,
    device: null,
    limits: null,
    features: [],
    error: null
  };

  function addCheck(name, success, details = "") {
    result.checks.push({ name, success, details });
  }

  if (!navigator.gpu) {
    addCheck("WebGPU API", false, "navigator.gpu недоступен");
    result.error = "WebGPU API недоступен.";
    return result;
  }

  addCheck("WebGPU API", true, "API обнаружен");

  try {
    const adapter = await navigator.gpu.requestAdapter();

    if (!adapter) {
      addCheck("GPU-адаптер", false, "Браузер не вернул адаптер");
      result.error = "GPU-адаптер не найден.";
      return result;
    }

    result.adapter = adapter;
    addCheck("GPU-адаптер", true, "Адаптер получен");

    result.features = Array.from(adapter.features || []);

    result.limits = {
      maxBufferSize: adapter.limits?.maxBufferSize,
      maxStorageBufferBindingSize: adapter.limits?.maxStorageBufferBindingSize,
      maxComputeWorkgroupSizeX: adapter.limits?.maxComputeWorkgroupSizeX,
      maxComputeInvocationsPerWorkgroup: adapter.limits?.maxComputeInvocationsPerWorkgroup
    };

    addCheck("GPU limits", Boolean(adapter.limits), "Информация о лимитах получена");

    try {
      const device = await adapter.requestDevice();

      if (!device) {
        addCheck("GPU device", false, "Устройство не создано");
        result.error = "Не удалось создать GPU device.";
        return result;
      }

      result.device = device;

      addCheck("GPU device", true, "Устройство создано");

      addCheck(
        "GPU queue",
        Boolean(device.queue && typeof device.queue.submit === "function"),
        "Проверка очереди команд"
      );

      addCheck(
        "Shader module API",
        typeof device.createShaderModule === "function",
        "Проверка API шейдеров"
      );

      addCheck(
        "Compute pipeline API",
        typeof device.createComputePipeline === "function",
        "Проверка API compute pipeline"
      );

    } catch (error) {
      addCheck("GPU device", false, error.message || "Ошибка создания устройства");
      result.error = error.message || "Ошибка создания GPU device.";
    }

  } catch (error) {
    addCheck("Получение GPU-адаптера", false, error.message || "Ошибка WebGPU");
    result.error = error.message || "Ошибка WebGPU.";
  }

  return result;
}

function printGPUProbe(result) {
  log("--------------------------------");
  log("ПРОВЕРКА WEBGPU API");

  for (const check of result.checks) {
    log(
      (check.success ? "✓ " : "✗ ") +
      check.name +
      (check.details ? " — " + check.details : "")
    );
  }

  log(
    result.features.length > 0
      ? "GPU features: " + result.features.join(", ")
      : "GPU features: список пуст или недоступен."
  );

  if (result.limits) {
    log("GPU LIMITS:");

    for (const [name, value] of Object.entries(result.limits)) {
      log(name + ": " + (value === undefined ? "Недоступно" : value));
    }
  }

  if (result.error) {
    log("⚠️ WebGPU: " + result.error);
  }
}

// ========================================
// TEST 2 — GPU + MEMORY
// ========================================

async function runTest2() {
  if (gpuRunning || aiDiagnosticsRunning || uiTestRunning) {
    log("⚠️ Сначала дождись завершения текущей проверки.");
    return;
  }

  gpuRunning = true;

  setBusy(gpuButton, true, "TEST 2 выполняется...");
  setBusy(stopGPUButton, false);

  const allChecks = [];
  let gpuTestResult = null;
  let probeResult = null;
  let memoryInfo = null;
  let stopped = false;

  function addChecks(checks, prefix = "") {
    for (const check of checks) {
      allChecks.push({
        name: prefix + check.name,
        success: Boolean(check.success),
        details: check.details || ""
      });
    }
  }

  try {
    log("================================");
    log("PHONE CONTROL — TEST 2");
    log("GPU + MEMORY");
    log("Версия теста: " + TEST_VERSION);
    log("================================");

    log("ЭТАП 1/3 — ПРОВЕРКА WEBGPU");

    probeResult = await probeWebGPU();

    printGPUProbe(probeResult);
    addChecks(probeResult.checks, "WebGPU: ");

    if (probeResult.device) {
      try {
        probeResult.device.destroy();

        log("✓ Временное GPU-устройство закрыто.");

        allChecks.push({
          name: "Освобождение временного GPU device",
          success: true,
          details: "device.destroy() выполнен"
        });
      } catch (error) {
        allChecks.push({
          name: "Освобождение временного GPU device",
          success: false,
          details: error.message || "Ошибка закрытия"
        });
      }
    }

    log("--------------------------------");
    log("ЭТАП 2/3 — ВЫЧИСЛИТЕЛЬНЫЙ GPU TEST");

    try {
      const gpu = await getGPU();

      log("⚙️ Запускаю GPU TEST " + GPU_TEST_VERSION + "...");

      gpuTestResult = await gpu.testGPU(message => {
        log(message);
      });

      const gpuSuccess = Boolean(
        gpuTestResult &&
        gpuTestResult.success &&
        !gpuTestResult.stopped
      );

      allChecks.push({
        name: "GPU TEST " + GPU_TEST_VERSION,
        success: gpuSuccess,
        details: gpuSuccess
          ? "Встроенные вычислительные проверки пройдены"
          : "Встроенный GPU-тест завершился с проблемой"
      });

      if (gpuTestResult.report) {
        log("--------------------------------");
        log("ОТЧЁТ ВСТРОЕННОГО GPU TEST");
        log(gpuTestResult.report);
      }

      if (gpuTestResult.levels) {
        log("УРОВНИ GPU:");

        for (const level of gpuTestResult.levels) {
          log(typeof level === "string" ? level : JSON.stringify(level));
        }
      }

      log("Время GPU TEST: " + (gpuTestResult.totalTime ?? "Не указано") + " ms");

      if (gpuTestResult.stopped) {
        stopped = true;
        log("⚠️ Встроенный GPU-тест остановлен.");
      }

      if (gpuTestResult.error) {
        log("⚠️ GPU TEST: " + gpuTestResult.error);
      }

    } catch (error) {
      allChecks.push({
        name: "GPU TEST " + GPU_TEST_VERSION,
        success: false,
        details: error.message || "Ошибка запуска GPU-теста"
      });

      log("✗ Ошибка встроенного GPU TEST:");
      log(error.message || error);
    }

    log("--------------------------------");
    log("ЭТАП 3/3 — ПАМЯТЬ И ХРАНИЛИЩЕ");

    memoryInfo = await collectMemoryInfo();

    printMemoryInfo(memoryInfo);
    addChecks(memoryInfo.checks, "Memory: ");

    const passed = allChecks.filter(check => check.success).length;
    const failed = allChecks.length - passed;

    const gpuCoreAvailable = Boolean(
      probeResult &&
      probeResult.checks.some(
        check => check.name === "GPU device" && check.success
      )
    );

    const gpuComputePassed = Boolean(
      gpuTestResult &&
      gpuTestResult.success &&
      !gpuTestResult.stopped
    );

    const success = gpuCoreAvailable && gpuComputePassed && !stopped;

    log("================================");
    log("PHONE CONTROL — TEST 2 REPORT");
    log("================================");

    log("Версия: " + TEST_VERSION);
    log("Всего проверок: " + allChecks.length);
    log("Успешно: " + passed);
    log("Ошибок/недоступных API: " + failed);

    log("--------------------------------");
    log("ПОДРОБНЫЕ РЕЗУЛЬТАТЫ");

    for (const check of allChecks) {
      log(
        (check.success ? "✓ " : "⚠️ ") +
        check.name +
        (check.details ? " — " + check.details : "")
      );
    }

    log("--------------------------------");
    log("ИТОГ");

    log("WebGPU device создан: " + (gpuCoreAvailable ? "Да" : "Нет"));
    log("Вычислительный GPU TEST: " + (gpuComputePassed ? "Пройден" : "Не пройден"));
    log("Проверка памяти завершена: " + (memoryInfo ? "Да" : "Нет"));
    log("Нейросеть загружалась: Нет");

    log("--------------------------------");

    if (success) {
      log("✓ TEST 2 ЗАВЕРШЁН УСПЕШНО.");
    } else if (stopped) {
      log("⚠️ TEST 2 ОСТАНОВЛЕН.");
    } else {
      log("✗ TEST 2 ОБНАРУЖИЛ ПРОБЛЕМЫ.");
    }

    log("Итог проверок: " + passed + "/" + allChecks.length);
    log("================================");

    log("ОГРАНИЧЕНИЯ TEST 2:");
    log("⚠️ RAM устройства определяется только приблизительно, если API доступен.");
    log("⚠️ JS Heap — память JavaScript, а не вся оперативная память телефона.");
    log("⚠️ Storage API показывает хранилище браузера, а не RAM.");
    log("⚠️ Температура GPU и нагрев устройства не измеряются.");
    log("⚠️ Работа GPU с реальной нейросетью не проверялась.");
    log("================================");

  } catch (error) {
    log("✗ Критическая ошибка TEST 2:");
    log(error.message || error);
  } finally {
    gpuRunning = false;

    setBusy(gpuButton, false, "Проверить GPU");
    setBusy(stopGPUButton, true);
  }
}

async function checkGPU() {
  await runTest2();
}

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
// TEST 3 — INTERFACE + INTERACTION
// ========================================

async function runTest3() {
  if (gpuRunning || aiDiagnosticsRunning || uiTestRunning) {
    log("⚠️ Сначала дождись завершения текущей проверки.");
    return;
  }

  uiTestRunning = true;

  const checks = [];

  function addCheck(name, success, details = "") {
    checks.push({
      name,
      success: Boolean(success),
      details
    });

    log(
      (success ? "✓ " : "✗ ") +
      name +
      (details ? " — " + details : "")
    );
  }

  try {
    log("================================");
    log("PHONE CONTROL — TEST 3");
    log("INTERFACE + INTERACTION");
    log("Версия теста: " + UI_TEST_VERSION);
    log("================================");

    // Phase 1: DOM elements

    log("ЭТАП 1/5 — DOM ИНТЕРФЕЙС");

    const requiredElements = [
      ["status", statusElement],
      ["chat", chatElement],
      ["messageInput", messageInput],
      ["loadingPanel", loadingPanel],
      ["loadingStage", loadingStage],
      ["loadingPercent", loadingPercent],
      ["loadingFill", loadingFill]
    ];

    for (const [name, element] of requiredElements) {
      addCheck(
        "DOM: " + name,
        Boolean(element && element.isConnected),
        element && element.isConnected
          ? "Элемент найден в документе"
          : "Элемент отсутствует"
      );
    }

    // Phase 2: Buttons

    log("--------------------------------");
    log("ЭТАП 2/5 — КНОПКИ И ОБРАБОТЧИКИ");

    const requiredButtons = [
      ["connectButton", connectButton],
      ["loadAIButton", loadAIButton],
      ["unloadAIButton", unloadAIButton],
      ["stopAIButton", stopAIButton],
      ["checkAIButton", checkAIButton],
      ["memoryButton", memoryButton],
      ["gpuButton", gpuButton],
      ["stopGPUButton", stopGPUButton],
      ["sendButton", sendButton]
    ];

    for (const [name, button] of requiredButtons) {
      addCheck(
        "Кнопка: " + name,
        Boolean(button && button.isConnected),
        button && button.isConnected
          ? "Кнопка найдена"
          : "Кнопка отсутствует"
      );
    }

    const buttonHandlerNames = [
      "connectButton",
      "loadAIButton",
      "unloadAIButton",
      "stopAIButton",
      "checkAIButton",
      "memoryButton",
      "gpuButton",
      "stopGPUButton",
      "sendButton"
    ];

    for (const name of buttonHandlerNames) {
      addCheck(
        "Обработчик click: " + name,
        hasRegisteredHandler(name, "click"),
        hasRegisteredHandler(name, "click")
          ? "Обработчик зарегистрирован"
          : "Обработчик не зарегистрирован"
      );
    }

    addCheck(
      "Обработчик Enter",
      hasRegisteredHandler("messageInput", "keydown"),
      hasRegisteredHandler("messageInput", "keydown")
        ? "Обработчик клавиатуры зарегистрирован"
        : "Обработчик клавиатуры не зарегистрирован"
    );

    // Phase 3: Input field

    log("--------------------------------");
    log("ЭТАП 3/5 — ПОЛЕ ВВОДА");

    if (messageInput && messageInput.isConnected) {
      const originalValue = messageInput.value;

      try {
        messageInput.value = "  PHONE CONTROL TEST  ";

        addCheck(
          "Ввод текста",
          messageInput.value === "  PHONE CONTROL TEST  ",
          "Поле принимает текст"
        );

        const trimmed = messageInput.value.trim();

        addCheck(
          "Очистка пробелов",
          trimmed === "PHONE CONTROL TEST",
          "trim() возвращает ожидаемый текст"
        );

        messageInput.value = "";

        addCheck(
          "Очистка поля",
          messageInput.value === "",
          "Поле можно очистить"
        );

      } finally {
        messageInput.value = originalValue;
      }
    } else {
      addCheck("Проверка поля ввода", false, "Поле отсутствует");
    }

    // Phase 4: Command classification

    log("--------------------------------");
    log("ЭТАП 4/5 — ОБРАБОТКА КОМАНД");

    const commandTests = [
      ["test 1", "test1"],
      ["проверка ии", "test1"],
      ["gpu", "test2"],
      ["test 2", "test2"],
      ["test 3", "test3"],
      ["память", "memory"],
      ["стоп gpu", "stopgpu"],
      ["статус", "status"],
      ["обычный текст", "ai"],
      ["", "empty"]
    ];

    for (const [input, expected] of commandTests) {
      const actual = classifyCommand(input);

      addCheck(
        "Команда: " + (input || "(пустая строка)"),
        actual === expected,
        "Ожидалось: " + expected + "; получено: " + actual
      );
    }

    addCheck(
      "Команды без учёта регистра",
      classifyCommand("TEST 3") === "test3",
      "Верхний регистр распознаётся"
    );

    addCheck(
      "Команды с пробелами",
      classifyCommand("  test 3  ") === "test3",
      "Лишние пробелы по краям удаляются"
    );

    // Phase 5: Safe interface behavior

    log("--------------------------------");
    log("ЭТАП 5/5 — РАБОТА ИНТЕРФЕЙСА");

    if (chatElement && chatElement.isConnected) {
      const probe = document.createElement("div");

      probe.className = "message";
      probe.textContent = "PHONE CONTROL TEST 3 PROBE";

      try {
        chatElement.appendChild(probe);

        addCheck(
          "Добавление сообщения в чат",
          probe.parentElement === chatElement,
          "Сообщение добавлено в DOM"
        );

        addCheck(
          "Текст сообщения",
          probe.textContent === "PHONE CONTROL TEST 3 PROBE",
          "Текст отображается корректно"
        );

      } finally {
        probe.remove();
      }
    } else {
      addCheck("Добавление сообщения в чат", false, "Чат отсутствует");
    }

    if (statusElement && statusElement.isConnected) {
      const originalStatus = statusElement.textContent;

      try {
        setStatus("TEST 3");

        addCheck(
          "Обновление статуса",
          statusElement.textContent === "● TEST 3",
          "Статус обновляется"
        );

      } finally {
        statusElement.textContent = originalStatus;
      }
    } else {
      addCheck("Обновление статуса", false, "Элемент статуса отсутствует");
    }

    addCheck(
      "Счётчик ошибок JavaScript",
      runtimeErrorCount === 0,
      "Зафиксировано ошибок: " + runtimeErrorCount
    );

    addCheck(
      "Счётчик необработанных Promise",
      unhandledRejectionCount === 0,
      "Зафиксировано ошибок: " + unhandledRejectionCount
    );

    // Final report

    const passed = checks.filter(check => check.success).length;
    const failed = checks.length - passed;
    const success = failed === 0;

    log("================================");
    log("PHONE CONTROL — TEST 3 REPORT");
    log("================================");

    log("Версия: " + UI_TEST_VERSION);
    log("Всего проверок: " + checks.length);
    log("Успешно: " + passed);
    log("Ошибок: " + failed);

    log("--------------------------------");
    log("ПОДРОБНЫЕ РЕЗУЛЬТАТЫ");

    for (const check of checks) {
      log(
        (check.success ? "✓ " : "✗ ") +
        check.name +
        (check.details ? " — " + check.details : "")
      );
    }

    log("--------------------------------");
    log("ИТОГ");

    log("DOM интерфейс: " + (statusElement && chatElement ? "Проверен" : "Есть проблемы"));
    log("Кнопки: " + (requiredButtons.every(item => item[1]) ? "Найдены" : "Есть отсутствующие"));
    log("Обработчики: " + (buttonHandlerNames.every(name => hasRegisteredHandler(name, "click")) ? "Проверены" : "Есть проблемы"));
    log("Распознавание команд: Проверено");
    log("Нейросеть загружалась: Нет");
    log("Команды управления телефоном выполнялись: Нет");

    log("--------------------------------");

    if (success) {
      log("✓ TEST 3 ЗАВЕРШЁН УСПЕШНО.");
    } else {
      log("✗ TEST 3 ОБНАРУЖИЛ ПРОБЛЕМЫ.");
    }

    log("Итог проверок: " + passed + "/" + checks.length);
    log("================================");

    log("ОГРАНИЧЕНИЯ TEST 3:");
    log("⚠️ Проверяется регистрация обработчиков, а не реальное нажатие каждой кнопки.");
    log("⚠️ Не проверяется управление Android.");
    log("⚠️ Не проверяется реальная генерация ответов нейросетью.");
    log("⚠️ Не проверяется работа интерфейса после длительной непрерывной нагрузки.");
    log("⚠️ Счётчики ошибок учитывают ошибки, замеченные после запуска приложения.");
    log("================================");

  } catch (error) {
    log("✗ Критическая ошибка TEST 3:");
    log(error.message || error);
  } finally {
    uiTestRunning = false;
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
  if (!messageInput) {
    log("⚠️ Поле ввода не найдено.");
    return;
  }

  const message = messageInput.value.trim();

  if (!message) return;

  messageInput.value = "";

  log("Вы: " + message);

  const command = classifyCommand(message);

  if (command === "test2") {
    await runTest2();
    return;
  }

  if (command === "test3") {
    await runTest3();
    return;
  }

  if (command === "memory") {
    await checkMemory();
    return;
  }

  if (command === "stopgpu") {
    await stopGPU();
    return;
  }

  if (command === "test1") {
    await checkAIModule();
    return;
  }

  if (command === "status") {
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

  if (command === "empty") return;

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

function registerButton(name, button, callback) {
  if (!button) {
    log("⚠️ Не найдена кнопка: " + name);
    return;
  }

  button.addEventListener("click", callback);
  trackHandler(name, button, "click");
}

function initialize() {
  log("✓ PHONE CONTROL " + APP_VERSION + " запущен.");

  log("⚙️ Система управления подключена.");
  log("Ожидаю команд...");

  registerButton("connectButton", connectButton, connectPhone);
  registerButton("loadAIButton", loadAIButton, loadAI);
  registerButton("unloadAIButton", unloadAIButton, unloadAI);
  registerButton("stopAIButton", stopAIButton, stopAI);
  registerButton("checkAIButton", checkAIButton, checkAIModule);
  registerButton("memoryButton", memoryButton, checkMemory);
  registerButton("gpuButton", gpuButton, checkGPU);
  registerButton("stopGPUButton", stopGPUButton, stopGPU);
  registerButton("sendButton", sendButton, sendMessage);

  if (messageInput) {
    messageInput.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        sendMessage();
      }
    });

    trackHandler("messageInput", messageInput, "keydown");
  }

  log("✓ Все обработчики кнопок подключены.");
  log("✓ Диагностика AI: " + APP_VERSION);
  log("✓ GPU-модуль: " + GPU_TEST_VERSION);
  log("✓ Комплексный тест: " + TEST_VERSION);
  log("✓ Диагностика интерфейса: " + UI_TEST_VERSION);
  log("⚠️ Загрузка нейросети остаётся заблокированной.");
}

// ========================================
// GLOBAL ERRORS
// ========================================

window.addEventListener("error", event => {
  runtimeErrorCount++;

  log("✗ Ошибка приложения: " + event.message);
});

window.addEventListener("unhandledrejection", event => {
  unhandledRejectionCount++;

  log(
    "✗ Необработанная ошибка: " +
    (
      event.reason?.message ||
      event.reason ||
      "Неизвестная ошибка"
    )
  );
});

// ========================================
// START
// ========================================

initialize();
