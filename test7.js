
const TEST7_VERSION = "1.0.0";

let testRunning = false;
let stopRequested = false;

const chat = document.getElementById("chat");
const testButton = document.getElementById("test7Button");
const stopButton = document.getElementById("stopTest7Button");

function log(message) {
  if (!chat) return;

  chat.textContent += message + "\n";
  chat.scrollTop = chat.scrollHeight;
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function checkStop() {
  if (stopRequested) {
    throw new Error("TEST_STOPPED");
  }
}

async function runCheck(name, callback, optional = false) {
  checkStop();

  try {
    const result = await callback();

    if (result === true) {
      passed++;
      log("✓ " + name);
    } else if (optional) {
      unavailable++;
      log("ℹ " + name + " — не поддерживается");
    } else {
      failed++;
      log("✗ " + name);
    }
  } catch (error) {
    if (error.message === "TEST_STOPPED") {
      throw error;
    }

    failed++;
    log("✗ " + name + " — " + error.message);
  }

  checks++;
}

let checks = 0;
let passed = 0;
let failed = 0;
let unavailable = 0;

async function testLocalStorage() {
  if (!window.localStorage) return false;

  const key = "__phone_control_test7__";

  try {
    localStorage.setItem(key, "test");
    const result = localStorage.getItem(key);
    localStorage.removeItem(key);

    return result === "test";
  } catch (error) {
    try {
      localStorage.removeItem(key);
    } catch (_) {}

    throw error;
  }
}

async function testSessionStorage() {
  if (!window.sessionStorage) return false;

  const key = "__phone_control_test7__";

  try {
    sessionStorage.setItem(key, "test");
    const result = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);

    return result === "test";
  } catch (error) {
    try {
      sessionStorage.removeItem(key);
    } catch (_) {}

    throw error;
  }
}

async function testIndexedDB() {
  if (!window.indexedDB) return false;

  const dbName = "PHONE_CONTROL_TEST7_TEMP";

  return new Promise((resolve, reject) => {
    let database;
    let finished = false;

    function finish(value) {
      if (finished) return;
      finished = true;

      if (database) {
        database.close();
      }

      try {
        const deletion = indexedDB.deleteDatabase(dbName);

        deletion.onsuccess = () => resolve(value);
        deletion.onerror = () => resolve(false);
        deletion.onblocked = () => resolve(false);
      } catch (_) {
        resolve(false);
      }
    }

    try {
      const request = indexedDB.open(dbName, 1);

      request.onupgradeneeded = () => {
        request.result.createObjectStore("test");
      };

      request.onerror = () => {
        reject(request.error || new Error("IndexedDB open error"));
      };

      request.onsuccess = () => {
        database = request.result;

        try {
          const transaction = database.transaction(
            "test",
            "readwrite"
          );

          const store = transaction.objectStore("test");

          store.put("PHONE CONTROL", "value");

          transaction.oncomplete = () => {
            try {
              const readTransaction = database.transaction(
                "test",
                "readonly"
              );

              const readRequest = readTransaction
                .objectStore("test")
                .get("value");

              readRequest.onsuccess = () => {
                finish(readRequest.result === "PHONE CONTROL");
              };

              readRequest.onerror = () => {
                finish(false);
              };
            } catch (_) {
              finish(false);
            }
          };

          transaction.onerror = () => finish(false);
          transaction.onabort = () => finish(false);

        } catch (_) {
          finish(false);
        }
      };
    } catch (error) {
      reject(error);
    }
  });
}

async function testWebGL() {
  const canvas = document.createElement("canvas");

  const context =
    canvas.getContext("webgl2") ||
    canvas.getContext("webgl");

  if (!context) return false;

  const extension = context.getExtension("WEBGL_lose_context");

  if (extension) {
    extension.loseContext();
  }

  return true;
}

async function testWebGPU() {
  if (!navigator.gpu) return false;

  const adapter = await navigator.gpu.requestAdapter();

  if (!adapter) return false;

  return Boolean(adapter.limits);
}

async function runTest7() {
  if (testRunning) return;

  testRunning = true;
  stopRequested = false;

  checks = 0;
  passed = 0;
  failed = 0;
  unavailable = 0;

  if (testButton) testButton.disabled = true;
  if (stopButton) stopButton.disabled = false;

  log("");
  log("================================");
  log("PHONE CONTROL — TEST 7");
  log("Совместимость устройств");
  log("Версия: " + TEST7_VERSION);
  log("================================");

  const startTime = performance.now();

  try {
    const ua = navigator.userAgent || "Не определён";

    log("БРАУЗЕР И УСТРОЙСТВО");
    log("User Agent: " + ua);
    log("Платформа: " + (navigator.platform || "Не определена"));
    log("Экран: " + screen.width + "x" + screen.height);
    log("Viewport: " + window.innerWidth + "x" + window.innerHeight);
    log("Ядра CPU (подсказка): " +
      (navigator.hardwareConcurrency || "недоступно"));
    log("Память устройства (подсказка): " +
      (navigator.deviceMemory || "недоступно"));
    log("Сетевое состояние: " +
      (navigator.onLine ? "онлайн" : "офлайн"));

    log("");
    log("ЭТАП 1 — ОСНОВНЫЕ API");

    await runCheck("Promise", () =>
      typeof Promise === "function"
    );

    await runCheck("Fetch API", () =>
      typeof fetch === "function"
    );

    await runCheck("URL API", () =>
      typeof URL === "function"
    );

    await runCheck("TextEncoder", () =>
      typeof TextEncoder === "function"
    );

    await runCheck("AbortController", () =>
      typeof AbortController === "function"
    );

    await runCheck("WebAssembly", () =>
      typeof WebAssembly === "object"
    );

    await runCheck("WebAssembly validation", () =>
      WebAssembly.validate(
        new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])
      )
    );

    await runCheck("Crypto API", () =>
      Boolean(window.crypto && crypto.getRandomValues)
    );

    log("");
    log("ЭТАП 2 — ГРАФИКА");

    await runCheck("WebGL", testWebGL, true);

    await runCheck("WebGPU API", () =>
      Boolean(navigator.gpu),
      true
    );

    await runCheck("WebGPU adapter", testWebGPU, true);

    await runCheck("Canvas 2D", () => {
      const canvas = document.createElement("canvas");
      return Boolean(canvas.getContext("2d"));
    });

    await runCheck("OffscreenCanvas", () =>
      typeof OffscreenCanvas === "function",
      true
    );

    log("");
    log("ЭТАП 3 — ХРАНИЛИЩА");

    await runCheck("localStorage", testLocalStorage, true);

    await runCheck("sessionStorage", testSessionStorage, true);

    await runCheck("IndexedDB", testIndexedDB, true);

    await runCheck("Cache API", () =>
      "caches" in window,
      true
    );

    log("");
    log("ЭТАП 4 — МОБИЛЬНАЯ СРЕДА");

    await runCheck("Touch Events", () =>
      "ontouchstart" in window ||
      navigator.maxTouchPoints > 0,
      true
    );

    await runCheck("Pointer Events", () =>
      typeof PointerEvent === "function",
      true
    );

    await runCheck("Media Queries", () =>
      typeof window.matchMedia === "function"
    );

    await runCheck("ResizeObserver", () =>
      typeof ResizeObserver === "function",
      true
    );

    await runCheck("IntersectionObserver", () =>
      typeof IntersectionObserver === "function",
      true
    );

    await runCheck("requestAnimationFrame", () =>
      typeof requestAnimationFrame === "function"
    );

    await runCheck("Web Workers API", () =>
      typeof Worker === "function",
      true
    );

    await runCheck("Service Worker API", () =>
      "serviceWorker" in navigator,
      true
    );

    log("");
    log("ЭТАП 5 — CSS И АДАПТАЦИЯ");

    await runCheck("CSS.supports", () =>
      Boolean(window.CSS && CSS.supports)
    );

    await runCheck("Flexbox", () =>
      CSS.supports("display", "flex")
    );

    await runCheck("CSS Grid", () =>
      CSS.supports("display", "grid")
    );

    await runCheck("Viewport meta", () => {
      const meta = document.querySelector(
        'meta[name="viewport"]'
      );

      return Boolean(meta);
    });

    checkStop();

    log("");
    log("================================");
    log("ИТОГОВЫЙ ОТЧЁТ TEST 7");
    log("================================");

    log("Проверок выполнено: " + checks);
    log("Успешно: " + passed);
    log("Не поддерживается: " + unavailable);
    log("Ошибок: " + failed);

    const duration = (
      (performance.now() - startTime) / 1000
    ).toFixed(2);

    log("Время: " + duration + " сек.");

    if (failed === 0) {
      log("РЕЗУЛЬТАТ: КРИТИЧЕСКИХ ОШИБОК НЕ ОБНАРУЖЕНО");
    } else {
      log("РЕЗУЛЬТАТ: ОБНАРУЖЕНЫ ПРОБЛЕМЫ");
    }

    log("");
    log("Важно: проверено только текущее устройство и браузер.");
    log("Совместимость с другими устройствами не подтверждена.");
    log("Реальная загрузка AI и управление Android не проверялись.");

  } catch (error) {
    if (error.message === "TEST_STOPPED") {
      log("");
      log("TEST 7 остановлен пользователем.");
      log("Выполнено проверок: " + checks);
    } else {
      log("");
      log("КРИТИЧЕСКАЯ ОШИБКА TEST 7:");
      log(error.message);
    }
  } finally {
    testRunning = false;

    if (testButton) testButton.disabled = false;
    if (stopButton) stopButton.disabled = true;

    log("================================");
    log("TEST 7 завершён.");
    log("================================");
  }
}

function stopTest7() {
  if (!testRunning) return;

  stopRequested = true;
  log("Получена команда остановки TEST 7...");
}

if (testButton) {
  testButton.addEventListener("click", runTest7);
}

if (stopButton) {
  stopButton.addEventListener("click", stopTest7);
}
