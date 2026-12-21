
const TEST8_VERSION = "1.0.0";

const AI_MODULE_URL = "./ai_model.js?v=4";
const GPU_MODULE_URL = "./gpu_test.js?v=451";
const EXPECTED_GPU_VERSION = "4.5.1";

let test8Running = false;
let stopRequested = false;

let checks = [];
let passed = 0;
let failed = 0;
let skipped = 0;

const chat = document.getElementById("chat");
const testButton = document.getElementById("test8Button");
const stopButton = document.getElementById("stopTest8Button");

let originalButtonStates = [];
let originalInputState = null;

function log(message) {
  if (!chat) return;

  const item = document.createElement("div");
  item.textContent = String(message);

  chat.appendChild(item);
  chat.scrollTop = chat.scrollHeight;
}

function addCheck(name, success, details = "") {
  const result = {
    name,
    success: Boolean(success),
    details: String(details || "")
  };

  checks.push(result);

  if (result.success) {
    passed++;
  } else {
    failed++;
  }

  log(
    (result.success ? "✓ " : "✗ ") +
    result.name +
    (result.details ? " — " + result.details : "")
  );
}

function addSkipped(name, details = "") {
  skipped++;

  log("ℹ " + name + (details ? " — " + details : ""));
}

function checkStop() {
  if (stopRequested) {
    throw new Error("TEST8_STOPPED");
  }
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function lockInterface() {
  const buttons = Array.from(document.querySelectorAll("button"));

  originalButtonStates = buttons.map(button => ({
    button,
    disabled: button.disabled
  }));

  for (const button of buttons) {
    if (button !== stopButton) {
      button.disabled = true;
    }
  }

  const input = document.getElementById("messageInput");

  if (input) {
    originalInputState = input.disabled;
    input.disabled = true;
  }

  if (testButton) testButton.disabled = true;
  if (stopButton) stopButton.disabled = false;
}

function unlockInterface() {
  for (const item of originalButtonStates) {
    if (item.button && item.button.isConnected) {
      item.button.disabled = item.disabled;
    }
  }

  const input = document.getElementById("messageInput");

  if (input && originalInputState !== null) {
    input.disabled = originalInputState;
  }

  if (testButton) testButton.disabled = false;
  if (stopButton) stopButton.disabled = true;

  originalButtonStates = [];
  originalInputState = null;
}

function getRequiredElements() {
  return [
    "status",
    "chat",
    "messageInput",
    "loadingPanel",
    "loadingStage",
    "loadingPercent",
    "loadingFill",
    "connectButton",
    "checkAIButton",
    "loadAIButton",
    "unloadAIButton",
    "stopAIButton",
    "memoryButton",
    "gpuButton",
    "stopGPUButton",
    "sendButton",
    "test6Button",
    "stopTest6Button",
    "test7Button",
    "stopTest7Button"
  ];
}

async function testDOM() {
  log("");
  log("ЭТАП 1 — АРХИТЕКТУРА И ИНТЕРФЕЙС");

  for (const id of getRequiredElements()) {
    checkStop();

    const element = document.getElementById(id);

    addCheck(
      "DOM: " + id,
      Boolean(element && element.isConnected),
      element ? "Элемент найден" : "Элемент отсутствует"
    );
  }

  addCheck(
    "Браузерное окружение",
    typeof window !== "undefined" &&
    typeof document !== "undefined",
    "Window и Document доступны"
  );

  addCheck(
    "ES Modules",
    typeof import.meta.url === "string",
    "Модульная среда работает"
  );

  addCheck(
    "HTTPS / Secure Context",
    window.isSecureContext === true,
    window.isSecureContext
      ? "Безопасный контекст"
      : "Небезопасный контекст"
  );
}

async function testAIModule() {
  log("");
  log("ЭТАП 2 — AI-МОДУЛЬ И ЗАЩИТА");

  checkStop();

  let ai;

  try {
    ai = await import(AI_MODULE_URL);

    addCheck(
      "Импорт AI-модуля",
      Boolean(ai),
      "ai_model.js подключён"
    );
  } catch (error) {
    addCheck(
      "Импорт AI-модуля",
      false,
      error.message || "Ошибка импорта"
    );
    return;
  }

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

  for (const name of requiredFunctions) {
    checkStop();

    addCheck(
      "AI API: " + name,
      typeof ai[name] === "function",
      typeof ai[name] === "function"
        ? "Функция доступна"
        : "Функция отсутствует"
    );
  }

  addCheck(
    "Версия AI-диагностики",
    typeof ai.AI_DIAGNOSTICS_VERSION === "string",
    ai.AI_DIAGNOSTICS_VERSION || "Версия не найдена"
  );

  let loaded;

  try {
    loaded = ai.isModelLoaded();

    addCheck(
      "Проверка состояния модели",
      typeof loaded === "boolean",
      typeof loaded === "boolean"
        ? loaded ? "Модель загружена" : "Модель не загружена"
        : "Не удалось определить состояние"
    );

    if (typeof loaded === "boolean") {
      addCheck(
        "Модель остаётся выгруженной",
        loaded === false,
        loaded
          ? "ВНИМАНИЕ: модель уже загружена"
          : "Модель не загружена"
      );
    }
  } catch (error) {
    addCheck(
      "Проверка состояния модели",
      false,
      error.message || "Ошибка проверки"
    );
  }

  checkStop();

  let diagnostics;

  try {
    diagnostics = await ai.runDiagnostics();

    addCheck(
      "Запуск AI diagnostics",
      Boolean(diagnostics && Array.isArray(diagnostics.checks)),
      "Диагностический отчёт получен"
    );
  } catch (error) {
    addCheck(
      "Запуск AI diagnostics",
      false,
      error.message || "Ошибка диагностики"
    );
    return;
  }

  if (!diagnostics || !Array.isArray(diagnostics.checks)) {
    return;
  }

  const total = diagnostics.checks.length;
  const diagnosticPassed = diagnostics.checks.filter(
    item => item.success
  ).length;

  const diagnosticFailed = total - diagnosticPassed;

  addCheck(
    "Результат внутренней AI-диагностики",
    diagnosticFailed === 0 && diagnostics.success === true,
    diagnosticPassed + "/" + total + " внутренних проверок успешно"
  );

  log("--------------------------------");
  log("ВНУТРЕННИЙ AI-ОТЧЁТ");

  for (const item of diagnostics.checks) {
    log(
      (item.success ? "✓ " : "✗ ") +
      item.name +
      (item.details ? " — " + item.details : "")
    );
  }

  if (diagnostics.configuration) {
    const allowed = diagnostics.configuration.modelLoadingAllowed;

    addCheck(
      "Защита загрузки нейросети",
      allowed === false,
      allowed === false
        ? "Загрузка остаётся заблокированной"
        : "Не удалось подтвердить блокировку загрузки"
    );
  } else {
    addCheck(
      "Защита загрузки нейросети",
      false,
      "Конфигурация загрузки не найдена в отчёте"
    );
  }

  if (diagnostics.state) {
    addCheck(
      "AI не выполняет генерацию",
      diagnostics.state.generating === false,
      diagnostics.state.generating === false
        ? "Генерация не активна"
        : "Генерация активна или состояние неизвестно"
    );

    addCheck(
      "AI не загружает модель",
      diagnostics.state.loading === false,
      diagnostics.state.loading === false
        ? "Загрузка не выполняется"
        : "Загрузка активна или состояние неизвестно"
    );
  }

  if (diagnostics.tokenizer) {
    addSkipped(
      "Отдельная проверка токенизатора",
      diagnostics.tokenizer.tested
        ? "Внутренняя диагностика отмечает проверку выполненной"
        : diagnostics.tokenizer.reason || "Не проверялся"
    );
  }

  if (Array.isArray(diagnostics.limitations)) {
    for (const limitation of diagnostics.limitations) {
      log("⚠️ AI limitation: " + limitation);
    }
  }
}

async function testGPUModule() {
  log("");
  log("ЭТАП 3 — GPU И ВЫЧИСЛИТЕЛЬНЫЙ ИНТЕРФЕЙС");

  checkStop();

  let gpu;

  try {
    gpu = await import(GPU_MODULE_URL);

    addCheck(
      "Импорт GPU-модуля",
      Boolean(gpu),
      "gpu_test.js подключён"
    );
  } catch (error) {
    addCheck(
      "Импорт GPU-модуля",
      false,
      error.message || "Ошибка импорта"
    );
    return;
  }

  addCheck(
    "GPU TEST VERSION",
    gpu.GPU_TEST_VERSION === EXPECTED_GPU_VERSION,
    "Ожидается " + EXPECTED_GPU_VERSION +
    ", получено " + (gpu.GPU_TEST_VERSION || "неизвестно")
  );

  addCheck(
    "GPU API: testGPU",
    typeof gpu.testGPU === "function",
    "Функция вычислительной диагностики"
  );

  addCheck(
    "GPU API: stopTest",
    typeof gpu.stopTest === "function",
    "Функция остановки GPU-теста"
  );

  addCheck(
    "WebGPU API",
    Boolean(navigator.gpu),
    navigator.gpu ? "navigator.gpu доступен" : "WebGPU недоступен"
  );

  if (!navigator.gpu) {
    addSkipped("GPU adapter", "WebGPU API отсутствует");
    return;
  }

  let adapter = null;

  try {
    adapter = await navigator.gpu.requestAdapter();

    addCheck(
      "GPU adapter",
      Boolean(adapter),
      adapter ? "Адаптер получен" : "Адаптер не найден"
    );
  } catch (error) {
    addCheck(
      "GPU adapter",
      false,
      error.message || "Ошибка получения адаптера"
    );
    return;
  }

  if (!adapter) return;

  addCheck(
    "GPU limits",
    Boolean(adapter.limits),
    "Информация о лимитах адаптера"
  );

  addCheck(
    "GPU features",
    Boolean(adapter.features),
    "Список возможностей адаптера доступен"
  );

  addCheck(
    "GPU maxBufferSize",
    typeof adapter.limits.maxBufferSize === "number",
    "Лимит буфера: " +
    (adapter.limits.maxBufferSize || "недоступен")
  );

  addCheck(
    "GPU compute workgroup",
    typeof adapter.limits.maxComputeWorkgroupSizeX === "number",
    "Лимит compute workgroup доступен"
  );

  addSkipped(
    "Повторный вычислительный GPU-тест",
    "Не запускается повторно, чтобы не создавать лишнюю нагрузку"
  );

  addSkipped(
    "Реальная работа нейросети на GPU",
    "Модель не загружается"
  );
}

async function testStorageAndBrowser() {
  log("");
  log("ЭТАП 4 — ХРАНИЛИЩА И БРАУЗЕРНЫЕ API");

  checkStop();

  const apiChecks = [
    ["Fetch API", typeof fetch === "function"],
    ["Promise", typeof Promise === "function"],
    ["WebAssembly", typeof WebAssembly === "object"],
    ["TextEncoder", typeof TextEncoder === "function"],
    ["AbortController", typeof AbortController === "function"],
    ["Web Workers", typeof Worker === "function"],
    ["IndexedDB", Boolean(window.indexedDB)],
    ["Cache API", "caches" in window],
    ["CSS Grid", Boolean(window.CSS && CSS.supports("display", "grid"))],
    ["Flexbox", Boolean(window.CSS && CSS.supports("display", "flex"))],
    ["Touch support", "ontouchstart" in window || navigator.maxTouchPoints > 0],
    ["ResizeObserver", typeof ResizeObserver === "function"]
  ];

  for (const [name, success] of apiChecks) {
    checkStop();
    addCheck(name, success, success ? "Доступно" : "Недоступно");
  }

  const key = "__PHONE_CONTROL_TEST8_TEMP__";

  try {
    localStorage.setItem(key, "test8");

    const value = localStorage.getItem(key);

    localStorage.removeItem(key);

    addCheck(
      "LocalStorage round-trip",
      value === "test8" && localStorage.getItem(key) === null,
      "Временная запись прочитана и удалена"
    );
  } catch (error) {
    try {
      localStorage.removeItem(key);
    } catch (_) {}

    addCheck(
      "LocalStorage round-trip",
      false,
      error.message || "Ошибка хранилища"
    );
  }
}

async function testStability() {
  log("");
  log("ЭТАП 5 — СТАБИЛЬНОСТЬ И АСИНХРОННОСТЬ");

  checkStop();

  let promiseResult = false;

  try {
    const value = await Promise.resolve("PHONE CONTROL TEST 8");
    promiseResult = value === "PHONE CONTROL TEST 8";
  } catch (_) {
    promiseResult = false;
  }

  addCheck(
    "Promise resolution",
    promiseResult,
    "Асинхронный результат корректен"
  );

  let timerResult = false;

  try {
    await new Promise(resolve => {
      setTimeout(() => {
        timerResult = true;
        resolve();
      }, 50);
    });
  } catch (_) {
    timerResult = false;
  }

  addCheck(
    "Timer execution",
    timerResult,
    "Таймер завершился"
  );

  let microtaskResult = false;

  try {
    await Promise.resolve().then(() => {
      microtaskResult = true;
    });
  } catch (_) {
    microtaskResult = false;
  }

  addCheck(
    "Microtask queue",
    microtaskResult,
    "Очередь микрозадач работает"
  );

  let jsonResult = false;

  try {
    const original = {
      version: TEST8_VERSION,
      test: "final",
      active: true
    };

    const restored = JSON.parse(JSON.stringify(original));

    jsonResult =
      restored.version === original.version &&
      restored.test === original.test &&
      restored.active === original.active;
  } catch (_) {
    jsonResult = false;
  }

  addCheck(
    "JSON serialization",
    jsonResult,
    "Сериализация и чтение выполнены"
  );

  let textSafe = false;

  try {
    const probe = document.createElement("div");
    const payload = "<test>PHONE CONTROL</test>";

    probe.textContent = payload;

    textSafe =
      probe.textContent === payload &&
      probe.children.length === 0;
  } catch (_) {
    textSafe = false;
  }

  addCheck(
    "Безопасный вывод текста",
    textSafe,
    "textContent не создаёт HTML-элементы"
  );

  checkStop();

  await delay(100);

  addCheck(
    "Финальная проверка выполнения",
    !stopRequested,
    "Тест завершил этапы без команды остановки"
  );
}

async function runTest8() {
  if (test8Running) return;

  if (window.__PHONE_CONTROL_TEST7_RUNNING) {
    log("⚠️ TEST 7 ещё выполняется.");
    return;
  }

  test8Running = true;
  window.__PHONE_CONTROL_TEST8_RUNNING = true;

  stopRequested = false;
  checks = [];
  passed = 0;
  failed = 0;
  skipped = 0;

  lockInterface();

  const startTime = performance.now();

  log("");
  log("================================");
  log("PHONE CONTROL — TEST 8");
  log("ФИНАЛЬНАЯ КОМПЛЕКСНАЯ ПРОВЕРКА");
  log("Версия: " + TEST8_VERSION);
  log("================================");

  try {
    await testDOM();
    checkStop();

    await testAIModule();
    checkStop();

    await testGPUModule();
    checkStop();

    await testStorageAndBrowser();
    checkStop();

    await testStability();
    checkStop();

  } catch (error) {
    if (error.message === "TEST8_STOPPED") {
      log("");
      log("⚠️ TEST 8 остановлен пользователем.");
    } else {
      log("");
      log("✗ КРИТИЧЕСКАЯ ОШИБКА TEST 8:");
      log(error.message || error);

      addCheck(
        "Выполнение TEST 8",
        false,
        error.message || "Неизвестная ошибка"
      );
    }
  } finally {
    const duration = (
      (performance.now() - startTime) / 1000
    ).toFixed(2);

    log("");
    log("================================");
    log("ФИНАЛЬНЫЙ ОТЧЁТ TEST 8");
    log("================================");

    log("Проверок выполнено: " + checks.length);
    log("Успешно: " + passed);
    log("Ошибок: " + failed);
    log("Пропущено / не запускалось: " + skipped);
    log("Время: " + duration + " сек.");

    if (stopRequested) {
      log("РЕЗУЛЬТАТ: ТЕСТ ОСТАНОВЛЕН.");
    } else if (failed === 0) {
      log("РЕЗУЛЬТАТ: ВСЕ ВЫПОЛНЕННЫЕ ПРОВЕРКИ УСПЕШНЫ.");
    } else {
      log("РЕЗУЛЬТАТ: ОБНАРУЖЕНЫ ПРОБЛЕМЫ.");
    }

    log("--------------------------------");
    log("ОГРАНИЧЕНИЯ");

    log("AI-модель не загружалась.");
    log("Генерация AI не запускалась.");
    log("Токенизатор отдельно не тестировался.");
    log("Повторная тяжёлая GPU-нагрузка не запускалась.");
    log("Управление Android не выполнялось.");
    log("Совместимость других устройств не проверялась.");
    log("Проверка API не является полным аудитом безопасности.");

    log("================================");
    log("TEST 8 завершён.");
    log("================================");

    test8Running = false;
    window.__PHONE_CONTROL_TEST8_RUNNING = false;

    unlockInterface();
  }
}

function stopTest8() {
  if (!test8Running) return;

  stopRequested = true;
  log("⚠️ Получена команда остановки TEST 8...");
}

if (testButton) {
  testButton.addEventListener("click", runTest8);
}

if (stopButton) {
  stopButton.addEventListener("click", stopTest8);
}
