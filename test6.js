
const TEST6_VERSION = "1.0.0";

const AI_MODULE = "./ai_model.js?v=4";
const GPU_MODULE = "./gpu_test.js?v=451";

const GPU_ROUNDS = 2;
const STABILITY_DURATION = 30000;
const STABILITY_INTERVAL = 250;

let running = false;
let stopRequested = false;

function writeLog(message) {
  const chat = document.getElementById("chat");

  if (!chat) {
    console.error(message);
    return;
  }

  const item = document.createElement("div");
  item.className = "message";
  item.textContent = String(message);

  chat.appendChild(item);
  chat.scrollTop = chat.scrollHeight;
}

function addCheck(checks, name, success, details = "") {
  const check = {
    name,
    success: Boolean(success),
    details: String(details)
  };

  checks.push(check);

  writeLog(
    (check.success ? "✓ " : "✗ ") +
    check.name +
    (check.details ? " — " + check.details : "")
  );
}

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function lockInterface(stopButton) {
  const controls = Array.from(
    document.querySelectorAll("button, input")
  );

  const previousStates = controls.map(element => ({
    element,
    disabled: element.disabled
  }));

  for (const item of previousStates) {
    if (item.element !== stopButton) {
      item.element.disabled = true;
    }
  }

  if (stopButton) {
    stopButton.disabled = false;
  }

  return function unlock() {
    for (const item of previousStates) {
      if (item.element.isConnected) {
        item.element.disabled = item.disabled;
      }
    }
  };
}

async function runStabilityTest(checks) {
  writeLog("--------------------------------");
  writeLog("ЭТАП 3 — НАБЛЮДЕНИЕ ЗА СТАБИЛЬНОСТЬЮ");
  writeLog("Продолжительность: 30 секунд");
  writeLog("Режим: лёгкая периодическая проверка");

  const startedAt = performance.now();

  let ticks = 0;
  let maxDelay = 0;

  let expectedTime =
    performance.now() + STABILITY_INTERVAL;

  while (
    performance.now() - startedAt < STABILITY_DURATION
  ) {
    if (stopRequested) {
      break;
    }

    await wait(STABILITY_INTERVAL);

    if (stopRequested) {
      break;
    }

    const currentTime = performance.now();

    const delay = Math.max(
      0,
      currentTime - expectedTime
    );

    maxDelay = Math.max(maxDelay, delay);

    ticks++;

    expectedTime =
      currentTime + STABILITY_INTERVAL;

    if (ticks % 20 === 0) {
      writeLog(
        "⏱️ Стабильность: " +
        Math.round((currentTime - startedAt) / 1000) +
        "/30 сек."
      );
    }
  }

  const elapsed = performance.now() - startedAt;

  addCheck(
    checks,
    "Наблюдение за стабильностью",
    !stopRequested && elapsed >= 28000,
    "Время: " +
      (elapsed / 1000).toFixed(1) +
      " сек."
  );

  addCheck(
    checks,
    "Работа периодических операций",
    !stopRequested && ticks >= 60,
    "Выполнено циклов: " + ticks
  );

  addCheck(
    checks,
    "Максимальная задержка таймера",
    !stopRequested && Number.isFinite(maxDelay),
    maxDelay.toFixed(2) + " ms"
  );

  return {
    elapsed,
    ticks,
    maxDelay
  };
}

async function runTest6() {
  if (running || window.__PHONE_CONTROL_TEST6_RUNNING) {
    writeLog("⚠️ TEST 6 уже выполняется.");
    return;
  }

  if (window.__PHONE_CONTROL_TEST5_RUNNING) {
    writeLog("⚠️ Сначала дождись завершения TEST 5.");
    return;
  }

  running = true;
  stopRequested = false;
  window.__PHONE_CONTROL_TEST6_RUNNING = true;

  const checks = [];

  const button = document.getElementById("test6Button");
  const stopButton = document.getElementById("stopTest6Button");

  const unlockInterface = lockInterface(stopButton);

  let runtimeErrors = 0;
  let promiseErrors = 0;

  const onRuntimeError = () => {
    runtimeErrors++;
  };

  const onPromiseError = () => {
    promiseErrors++;
  };

  window.addEventListener("error", onRuntimeError);
  window.addEventListener(
    "unhandledrejection",
    onPromiseError
  );

  const startedAt = performance.now();

  let ai = null;
  let gpu = null;

  try {
    writeLog("================================");
    writeLog("PHONE CONTROL — TEST 6");
    writeLog("AI + GPU + STABILITY");
    writeLog("Версия теста: " + TEST6_VERSION);
    writeLog("Режим: CONTROLLED DIAGNOSTICS");
    writeLog("================================");

    // ====================================
    // PHASE 1 — MODULE INTEGRATION
    // ====================================

    writeLog("ЭТАП 1 — ПОДКЛЮЧЕНИЕ МОДУЛЕЙ");

    try {
      ai = await import(AI_MODULE);

      addCheck(
        checks,
        "Импорт AI-модуля",
        Boolean(ai),
        "AI module подключён"
      );

      const aiFunctions = [
        "checkModel",
        "runDiagnostics",
        "loadModel",
        "askAI",
        "stopGeneration",
        "unloadModel",
        "isModelLoaded"
      ];

      for (const name of aiFunctions) {
        addCheck(
          checks,
          "AI API: " + name,
          typeof ai[name] === "function",
          typeof ai[name] === "function"
            ? "Функция доступна"
            : "Функция отсутствует"
        );
      }

      addCheck(
        checks,
        "Версия AI",
        ai.AI_DIAGNOSTICS_VERSION === "1.0.0",
        String(ai.AI_DIAGNOSTICS_VERSION)
      );

    } catch (error) {
      addCheck(
        checks,
        "Импорт AI-модуля",
        false,
        error.message || String(error)
      );
    }

    if (stopRequested) {
      throw new Error("Тест остановлен пользователем.");
    }

    try {
      gpu = await import(GPU_MODULE);

      addCheck(
        checks,
        "Импорт GPU-модуля",
        Boolean(gpu),
        "GPU module подключён"
      );

      addCheck(
        checks,
        "Версия GPU",
        gpu.GPU_TEST_VERSION === "4.5.1",
        String(gpu.GPU_TEST_VERSION)
      );

      addCheck(
        checks,
        "GPU testGPU API",
        typeof gpu.testGPU === "function",
        "Функция доступна"
      );

      addCheck(
        checks,
        "GPU stopTest API",
        typeof gpu.stopTest === "function",
        "Функция остановки доступна"
      );

    } catch (error) {
      addCheck(
        checks,
        "Импорт GPU-модуля",
        false,
        error.message || String(error)
      );
    }

    // ====================================
    // PHASE 2 — AI DIAGNOSTICS
    // ====================================

    writeLog("--------------------------------");
    writeLog("ЭТАП 2 — ДИАГНОСТИКА AI");

    if (ai) {
      try {
        const basic = ai.checkModel();

        addCheck(
          checks,
          "Базовая диагностика AI",
          Boolean(
            basic &&
            Array.isArray(basic.checks) &&
            typeof basic.success === "boolean"
          ),
          basic
            ? "Получено проверок: " + basic.checks.length
            : "Некорректный результат"
        );

        if (Array.isArray(basic?.checks)) {
          for (const item of basic.checks) {
            addCheck(
              checks,
              "AI basic: " + item.name,
              item.success,
              item.details || ""
            );
          }
        }

      } catch (error) {
        addCheck(
          checks,
          "Базовая диагностика AI",
          false,
          error.message || String(error)
        );
      }

      if (stopRequested) {
        throw new Error("Тест остановлен пользователем.");
      }

      try {
        const modelLoaded = ai.isModelLoaded();

        addCheck(
          checks,
          "Состояние модели",
          modelLoaded === false,
          modelLoaded
            ? "Модель уже загружена"
            : "Модель не загружена"
        );

        if (modelLoaded === false) {
          const result = await ai.runDiagnostics();

          addCheck(
            checks,
            "Полная диагностика AI",
            Boolean(
              result &&
              Array.isArray(result.checks) &&
              typeof result.success === "boolean"
            ),
            "Получен отчёт AI diagnostics"
          );

          for (const item of result.checks || []) {
            addCheck(
              checks,
              "AI: " + item.name,
              item.success,
              item.details || ""
            );
          }

          addCheck(
            checks,
            "Защита загрузки модели",
            result?.configuration?.modelLoadingAllowed === false,
            "Загрузка должна оставаться заблокированной"
          );

          addCheck(
            checks,
            "Модель осталась выгруженной",
            result?.state?.modelLoaded === false &&
            ai.isModelLoaded() === false,
            "Проверка состояния после диагностики"
          );

          addCheck(
            checks,
            "Нет активной загрузки",
            result?.state?.loading === false,
            "Проверка состояния загрузки"
          );

          addCheck(
            checks,
            "Нет активной генерации",
            result?.state?.generating === false,
            "Проверка состояния генерации"
          );

        } else {
          writeLog(
            "⚠️ Полная диагностика AI пропущена: " +
            "модель уже загружена."
          );
        }

      } catch (error) {
        addCheck(
          checks,
          "Полная диагностика AI",
          false,
          error.message || String(error)
        );
      }

    } else {
      addCheck(
        checks,
        "AI diagnostics",
        false,
        "AI-модуль недоступен"
      );
    }

    // ====================================
    // PHASE 3 — GPU AVAILABILITY
    // ====================================

    writeLog("--------------------------------");
    writeLog("ЭТАП 3 — ДОСТУПНОСТЬ GPU");

    addCheck(
      checks,
      "WebGPU API",
      Boolean(navigator.gpu),
      navigator.gpu
        ? "navigator.gpu доступен"
        : "WebGPU недоступен"
    );

    addCheck(
      checks,
      "Безопасный контекст",
      window.isSecureContext === true,
      window.isSecureContext
        ? "HTTPS"
        : "Небезопасный контекст"
    );

    // ====================================
    // PHASE 4 — CONTROLLED GPU TEST
    // ====================================

    writeLog("--------------------------------");
    writeLog("ЭТАП 4 — ОГРАНИЧЕННАЯ GPU-НАГРУЗКА");

    writeLog(
      "Количество запусков GPU-теста: " + GPU_ROUNDS
    );

    if (
      gpu &&
      typeof gpu.testGPU === "function" &&
      navigator.gpu &&
      !stopRequested
    ) {
      for (
        let round = 1;
        round <= GPU_ROUNDS;
        round++
      ) {
        if (stopRequested) break;

        writeLog("--------------------------------");
        writeLog("GPU ЗАПУСК " + round + "/" + GPU_ROUNDS);

        try {
          const result = await gpu.testGPU(writeLog);

          addCheck(
            checks,
            "GPU запуск " + round,
            result.success === true,
            result.stopped
              ? "Остановлен"
              : result.error || result.report
                ? String(result.error || result.report).slice(0, 180)
                : "Вычисления завершены"
          );

          if (!result.success) {
            writeLog(
              "⚠️ GPU-тест не прошёл. " +
              "Следующий запуск отменён."
            );
            break;
          }

        } catch (error) {
          addCheck(
            checks,
            "GPU запуск " + round,
            false,
            error.message || String(error)
          );
          break;
        }

        if (round < GPU_ROUNDS && !stopRequested) {
          await wait(1000);
        }
      }

    } else {
      addCheck(
        checks,
        "Запуск GPU",
        false,
        "GPU API или GPU-модуль недоступен"
      );
    }

    // ====================================
    // PHASE 5 — STABILITY
    // ====================================

    if (!stopRequested) {
      await runStabilityTest(checks);
    } else {
      writeLog("⚠️ Наблюдение за стабильностью пропущено.");
    }

    // ====================================
    // PHASE 6 — ERROR MONITORING
    // ====================================

    writeLog("--------------------------------");
    writeLog("ЭТАП 6 — МОНИТОРИНГ ОШИБОК");

    addCheck(
      checks,
      "JavaScript runtime errors",
      runtimeErrors === 0,
      "Ошибок: " + runtimeErrors
    );

    addCheck(
      checks,
      "Unhandled Promise rejections",
      promiseErrors === 0,
      "Ошибок: " + promiseErrors
    );

    addCheck(
      checks,
      "Состояние остановки",
      !stopRequested,
      stopRequested
        ? "Тест был остановлен"
        : "Тест не прерывался"
    );

  } catch (error) {
    writeLog("⚠️ TEST 6 прерван:");
    writeLog(error.message || String(error));

  } finally {
    window.removeEventListener("error", onRuntimeError);
    window.removeEventListener(
      "unhandledrejection",
      onPromiseError
    );

    if (gpu && stopRequested) {
      try {
        gpu.stopTest();
      } catch (_) {}
    }

    const passed = checks.filter(
      item => item.success
    ).length;

    const failed = checks.length - passed;

    const totalTime =
      performance.now() - startedAt;

    writeLog("================================");
    writeLog("PHONE CONTROL — TEST 6 REPORT");
    writeLog("================================");

    writeLog("Версия теста: " + TEST6_VERSION);
    writeLog("Всего проверок: " + checks.length);
    writeLog("Успешно: " + passed);
    writeLog("Ошибок/непройденных: " + failed);

    writeLog("--------------------------------");

    for (const item of checks) {
      writeLog(
        (item.success ? "✓ " : "✗ ") +
        item.name +
        (item.details ? " — " + item.details : "")
      );
    }

    writeLog("--------------------------------");

    writeLog(
      stopRequested
        ? "⚠️ TEST 6 ОСТАНОВЛЕН."
        : failed === 0
          ? "✓ TEST 6 ЗАВЕРШЁН УСПЕШНО."
          : "⚠️ TEST 6 ОБНАРУЖИЛ ПРОБЛЕМЫ."
    );

    writeLog(
      "ИТОГ: " + passed + "/" + checks.length
    );

    writeLog(
      "Общее время: " +
      (totalTime / 1000).toFixed(2) +
      " сек."
    );

    writeLog("--------------------------------");
    writeLog("ОГРАНИЧЕНИЯ TEST 6:");
    writeLog("Реальная загрузка нейросети не выполнялась.");
    writeLog("Генерация текста не запускалась.");
    writeLog("Реальный токенизатор отдельно не тестировался.");
    writeLog("GPU проверялся синтетическими вычислениями.");
    writeLog("Температура GPU не измерялась.");
    writeLog("Управление Android не выполнялось.");
    writeLog("================================");

    running = false;
    window.__PHONE_CONTROL_TEST6_RUNNING = false;

    if (button) {
      button.textContent = "TEST 6 — AI + GPU + стабильность";
    }

    unlockInterface();
  }
}

function stopTest6() {
  if (!running) {
    writeLog("ℹ️ TEST 6 сейчас не выполняется.");
    return;
  }

  stopRequested = true;

  writeLog("⚠️ Получена команда остановки TEST 6.");

  import(GPU_MODULE)
    .then(gpu => gpu.stopTest())
    .catch(() => {});
}

const testButton = document.getElementById("test6Button");
const stopButton = document.getElementById("stopTest6Button");

if (testButton) {
  testButton.addEventListener("click", runTest6);
  writeLog("✓ TEST 6 подключён.");
} else {
  writeLog("✗ Кнопка TEST 6 не найдена.");
}

if (stopButton) {
  stopButton.addEventListener("click", stopTest6);
}
