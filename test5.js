
const TEST5_VERSION = "1.0.0";

const AI_MODULE = "./ai_model.js?v=4";
const GPU_MODULE = "./gpu_test.js?v=451";

let running = false;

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
  const result = {
    name,
    success: Boolean(success),
    details: String(details)
  };

  checks.push(result);

  writeLog(
    (result.success ? "✓ " : "✗ ") +
    result.name +
    (result.details ? " — " + result.details : "")
  );
}

function lockInterface() {
  const controls = Array.from(
    document.querySelectorAll("button, input")
  );

  const previousStates = controls.map(element => ({
    element,
    disabled: element.disabled
  }));

  for (const item of previousStates) {
    item.element.disabled = true;
  }

  return function unlockInterface() {
    for (const item of previousStates) {
      if (item.element.isConnected) {
        item.element.disabled = item.disabled;
      }
    }
  };
}

async function runTest5() {
  if (running || window.__PHONE_CONTROL_TEST5_RUNNING) {
    writeLog("⚠️ TEST 5 уже выполняется.");
    return;
  }

  running = true;
  window.__PHONE_CONTROL_TEST5_RUNNING = true;

  const checks = [];
  const unlockInterface = lockInterface();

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

  try {
    writeLog("================================");
    writeLog("PHONE CONTROL — TEST 5");
    writeLog("ИНТЕГРАЦИЯ + AI");
    writeLog("Версия теста: " + TEST5_VERSION);
    writeLog("Режим: SAFE DIAGNOSTICS");
    writeLog("================================");

    // ====================================
    // PHASE 1 — APPLICATION INTEGRATION
    // ====================================

    writeLog("ЭТАП 1/5 — ИНТЕГРАЦИЯ ПРИЛОЖЕНИЯ");

    const requiredElements = [
      "status",
      "chat",
      "messageInput",
      "loadingPanel",
      "loadingStage",
      "loadingPercent",
      "loadingFill"
    ];

    for (const id of requiredElements) {
      const element = document.getElementById(id);

      addCheck(
        checks,
        "DOM: " + id,
        Boolean(element && element.isConnected),
        element ? "Элемент найден" : "Элемент отсутствует"
      );
    }

    const requiredButtons = [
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

    for (const id of requiredButtons) {
      const element = document.getElementById(id);

      addCheck(
        checks,
        "Кнопка: " + id,
        Boolean(element && element.isConnected),
        element ? "Кнопка найдена" : "Кнопка отсутствует"
      );
    }

    const appScript = document.querySelector(
      'script[type="module"][src*="app.js"]'
    );

    addCheck(
      checks,
      "Подключение app.js",
      Boolean(
        appScript &&
        appScript.getAttribute("src").includes("v=261")
      ),
      appScript
        ? appScript.getAttribute("src")
        : "Скрипт приложения не найден"
    );

    addCheck(
      checks,
      "Командный интерфейс",
      typeof window.runCommand === "function",
      "Проверка функции runCommand"
    );

    addCheck(
      checks,
      "Безопасный контекст",
      window.isSecureContext === true,
      window.isSecureContext
        ? "HTTPS доступен"
        : "Безопасный контекст не подтверждён"
    );

    // ====================================
    // PHASE 2 — AI MODULE INTEGRATION
    // ====================================

    writeLog("--------------------------------");
    writeLog("ЭТАП 2/5 — ПОДКЛЮЧЕНИЕ AI");

    let ai = null;

    try {
      ai = await import(AI_MODULE);

      addCheck(
        checks,
        "Импорт AI-модуля",
        Boolean(ai),
        "Модуль успешно импортирован"
      );

      const requiredAIFunctions = [
        "setProgressCallback",
        "loadModel",
        "askAI",
        "stopGeneration",
        "unloadModel",
        "isModelLoaded",
        "checkModel",
        "runDiagnostics"
      ];

      for (const name of requiredAIFunctions) {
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
        "Версия AI-модуля",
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

    // ====================================
    // PHASE 3 — GPU MODULE INTEGRATION
    // ====================================

    writeLog("--------------------------------");
    writeLog("ЭТАП 3/5 — ПОДКЛЮЧЕНИЕ GPU");

    try {
      const gpu = await import(GPU_MODULE);

      addCheck(
        checks,
        "Импорт GPU-модуля",
        Boolean(gpu),
        "Модуль успешно импортирован"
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
        "Функция тестирования доступна"
      );

      addCheck(
        checks,
        "GPU stopTest API",
        typeof gpu.stopTest === "function",
        "Функция остановки доступна"
      );

      writeLog(
        "ℹ️ GPU-нагрузка не запускалась."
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
    // PHASE 4 — SAFE AI DIAGNOSTICS
    // ====================================

    writeLog("--------------------------------");
    writeLog("ЭТАП 4/5 — БЕЗОПАСНАЯ ДИАГНОСТИКА AI");

    if (ai && typeof ai.checkModel === "function") {
      try {
        const basic = ai.checkModel();

        addCheck(
          checks,
          "Результат checkModel",
          Boolean(
            basic &&
            Array.isArray(basic.checks) &&
            typeof basic.success === "boolean"
          ),
          basic
            ? "Получено " + basic.checks.length + " проверок"
            : "Некорректный результат"
        );

      } catch (error) {
        addCheck(
          checks,
          "Выполнение checkModel",
          false,
          error.message || String(error)
        );
      }
    }

    if (ai && typeof ai.isModelLoaded === "function") {
      const modelLoaded = ai.isModelLoaded();

      addCheck(
        checks,
        "Состояние модели",
        modelLoaded === false,
        modelLoaded
          ? "Модель уже загружена — дальнейшая диагностика остановлена"
          : "Модель не загружена"
      );

      if (modelLoaded === false) {
        try {
          const result = await ai.runDiagnostics();

          addCheck(
            checks,
            "Запуск AI diagnostics",
            Boolean(
              result &&
              Array.isArray(result.checks) &&
              typeof result.success === "boolean"
            ),
            "Получен диагностический отчёт"
          );

          if (result && Array.isArray(result.checks)) {
            for (const check of result.checks) {
              addCheck(
                checks,
                "AI: " + check.name,
                check.success,
                check.details || ""
              );
            }
          }

          addCheck(
            checks,
            "Запрет загрузки модели",
            result?.configuration?.modelLoadingAllowed === false,
            "Загрузка должна оставаться заблокированной"
          );

          addCheck(
            checks,
            "Модель не загружена после проверки",
            result?.state?.modelLoaded === false,
            "Проверка не должна загружать веса модели"
          );

          addCheck(
            checks,
            "Нет активной загрузки",
            result?.state?.loading === false,
            "Состояние загрузки"
          );

          addCheck(
            checks,
            "Нет активной генерации",
            result?.state?.generating === false,
            "Состояние генерации"
          );

          if (result?.limitations) {
            for (const limitation of result.limitations) {
              writeLog("⚠️ " + limitation);
            }
          }

        } catch (error) {
          addCheck(
            checks,
            "AI diagnostics",
            false,
            error.message || String(error)
          );
        }
      }

    } else {
      addCheck(
        checks,
        "Состояние AI",
        false,
        "Невозможно проверить состояние модели"
      );
    }

    // ====================================
    // PHASE 5 — FINAL INTEGRATION
    // ====================================

    writeLog("--------------------------------");
    writeLog("ЭТАП 5/5 — ИТОГОВАЯ ПРОВЕРКА");

    addCheck(
      checks,
      "WebGPU API обнаружен",
      Boolean(navigator.gpu),
      navigator.gpu
        ? "API доступен; нагрузочный тест не запускался"
        : "WebGPU недоступен в этом браузере"
    );

    addCheck(
      checks,
      "JavaScript runtime errors",
      runtimeErrors === 0,
      "Ошибок во время TEST 5: " + runtimeErrors
    );

    addCheck(
      checks,
      "Unhandled Promise rejections",
      promiseErrors === 0,
      "Необработанных Promise: " + promiseErrors
    );

    // ====================================
    // FINAL REPORT
    // ====================================

    const passed = checks.filter(
      item => item.success
    ).length;

    const failed = checks.length - passed;

    writeLog("================================");
    writeLog("PHONE CONTROL — TEST 5 REPORT");
    writeLog("================================");

    writeLog("Версия приложения: 2.6.1");
    writeLog("Версия теста: " + TEST5_VERSION);
    writeLog("Всего проверок: " + checks.length);
    writeLog("Успешно: " + passed);
    writeLog("Ошибок: " + failed);

    writeLog("--------------------------------");

    for (const check of checks) {
      writeLog(
        (check.success ? "✓ " : "✗ ") +
        check.name +
        (check.details ? " — " + check.details : "")
      );
    }

    writeLog("--------------------------------");

    writeLog(
      failed === 0
        ? "✓ TEST 5 ЗАВЕРШЁН УСПЕШНО."
        : "⚠️ TEST 5 ОБНАРУЖИЛ ПРОБЛЕМЫ."
    );

    writeLog("ИТОГ: " + passed + "/" + checks.length);

    writeLog("--------------------------------");
    writeLog("ОГРАНИЧЕНИЯ TEST 5:");
    writeLog("Нейросеть не загружалась.");
    writeLog("Реальная генерация не запускалась.");
    writeLog("GPU-нагрузка не запускалась.");
    writeLog("Фактическое управление Android не выполнялось.");
    writeLog("Токенизатор отдельно не тестировался.");
    writeLog("================================");

  } catch (error) {
    writeLog("✗ Критическая ошибка TEST 5:");
    writeLog(error.message || String(error));

  } finally {
    window.removeEventListener("error", onRuntimeError);
    window.removeEventListener(
      "unhandledrejection",
      onPromiseError
    );

    unlockInterface();

    window.__PHONE_CONTROL_TEST5_RUNNING = false;
    running = false;
  }
}

// ========================================
// TEST 5 BUTTON
// ========================================

function installTest5Button() {
  const panels = Array.from(
    document.querySelectorAll("section.panel")
  );

  const testPanel = panels.find(panel =>
    panel.querySelector("h2")?.textContent.includes(
      "Комплексные тесты"
    )
  );

  const buttons = testPanel?.querySelector(".buttons");

  if (!buttons) {
    writeLog("⚠️ Не удалось добавить кнопку TEST 5.");
    return;
  }

  if (document.getElementById("test5Button")) {
    return;
  }

  const button = document.createElement("button");

  button.id = "test5Button";
  button.className = "test-button success";
  button.textContent = "TEST 5 — Интеграция + AI";

  button.addEventListener("click", runTest5);

  buttons.appendChild(button);

  writeLog("✓ TEST 5 подключён.");
  writeLog("✓ Интеграционная диагностика готова.");
}

installTest5Button();
