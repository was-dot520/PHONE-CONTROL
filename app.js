
const APP_VERSION = "2.4.0";
const GPU_TEST_VERSION = "4.5.1";
const TEST_VERSION = "2.0.0";

const AI_MODULE = "./ai_model.js?v=4";
const GPU_MODULE = "./gpu_test.js?v=451";

let aiModule = null;
let gpuModule = null;
let gpuRunning = false;
let aiDiagnosticsRunning = false;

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
// TEST 1 — ARCHITECTURE + AI
// ========================================

async function checkAIModule() {
  if (gpuRunning || aiDiagnosticsRunning) {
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

  // Device RAM estimate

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

  // JavaScript heap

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

  // Browser storage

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

    log(
      "Используется JS Heap: " +
      (heap.used / 1048576).toFixed(2) +
      " MB"
    );

    log(
      "Выделено JS Heap: " +
      (heap.total / 1048576).toFixed(2) +
      " MB"
    );

    log(
      "Лимит JS Heap: " +
      (heap.limit / 1048576).toFixed(2) +
      " MB"
    );
  }

  if (info.values.storage) {
    const storage = info.values.storage;

    if (typeof storage.usage === "number") {
      log(
        "Использовано хранилища: " +
        (storage.usage / 1048576).toFixed(2) +
        " MB"
      );
    }

    if (typeof storage.quota === "number") {
      log(
        "Квота хранилища: " +
        (storage.quota / 1048576).toFixed(2) +
        " MB"
      );
    }
  }

  for (const warning of info.warnings) {
    log("⚠️ " + warning);
  }
}

// Standalone memory button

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
    addCheck(
      "WebGPU API",
      false,
      "navigator.gpu недоступен"
    );

    result.error = "WebGPU API недоступен.";
    return result;
  }

  addCheck("WebGPU API", true, "API обнаружен");

  try {
    const adapter = await navigator.gpu.requestAdapter();

    if (!adapter) {
      addCheck(
        "GPU-адаптер",
        false,
        "Браузер не вернул адаптер"
      );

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

    addCheck(
      "GPU limits",
      Boolean(adapter.limits),
      "Информация о лимитах получена"
    );

    try {
      const device = await adapter.requestDevice();

      if (!device) {
        addCheck(
          "GPU device",
          false,
          "Устройство не создано"
        );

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
      addCheck(
        "GPU device",
        false,
        error.message || "Ошибка создания устройства"
      );

      result.error = error.message || "Ошибка создания GPU device.";
    }

  } catch (error) {
    addCheck(
      "Получение GPU-адаптера",
      false,
      error.message || "Ошибка WebGPU"
    );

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

  if (result.features.length > 0) {
    log("GPU features: " + result.features.join(", "));
  } else {
    log("GPU features: список пуст или недоступен.");
  }

  if (result.limits) {
    log("GPU LIMITS:");

    for (const [name, value] of Object.entries(result.limits)) {
      log(
        name + ": " +
        (value === undefined ? "Недоступно" : value)
      );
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
  if (gpuRunning || aiDiagnosticsRunning) {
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

    // Phase 1: WebGPU

    log("ЭТАП 1/3 — ПРОВЕРКА WEBGPU");

    probeResult = await probeWebGPU();

    printGPUProbe(probeResult);
    addChecks(probeResult.checks, "WebGPU: ");

    // Release temporary device before GPU module test.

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

    // Phase 2: Existing GPU test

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
          log(
            typeof level === "string"
              ? level
              : JSON.stringify(level)
          );
        }
      }

      log(
        "Время GPU TEST: " +
        (gpuTestResult.totalTime ?? "Не указано") +
        " ms"
      );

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

    // Phase 3: Memory

    log("--------------------------------");
    log("ЭТАП 3/3 — ПАМЯТЬ И ХРАНИЛИЩЕ");

    memoryInfo = await collectMemoryInfo();

    printMemoryInfo(memoryInfo);
    addChecks(memoryInfo.checks, "Memory: ");

    // Final report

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

// ========================================
// GPU BUTTON
// ========================================

async function checkGPU() {
  await runTest2();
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

  if (command === "gpu" || command === "test 2") {
    await runTest2();
    return;
  }

  if (command === "память") {
    await checkMemory();
    return;
  }

  if (command === "стоп gpu") {
    await stopGPU();
    return;
  }

  if (command === "test 1" || command === "проверка ии") {
    await checkAIModule();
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
  log("✓ Комплексный тест: " + TEST_VERSION);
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
