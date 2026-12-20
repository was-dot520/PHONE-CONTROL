
const APP_VERSION = "2.0.0";

const AI_MODULE = "./ai_model.js?v=2";
const GPU_MODULE = "./gpu_test.js?v=6";

// Элементы интерфейса
const elements = {
  status: document.getElementById("status"),
  chat: document.getElementById("chat"),
  command: document.getElementById("command"),
  sendButton: document.getElementById("sendButton"),

  loadingPanel: document.getElementById("loadingPanel"),
  loadingPercent: document.getElementById("loadingPercent"),
  loadingFill: document.getElementById("loadingFill"),
  loadingStage: document.getElementById("loadingStage"),

  connect: document.getElementById("connect"),
  loadAI: document.getElementById("loadAI"),
  unloadAI: document.getElementById("unloadAI"),
  stopAI: document.getElementById("stopAI"),
  checkAI: document.getElementById("checkAI"),
  memory: document.getElementById("memory"),
  gpu: document.getElementById("gpu"),
  stopGPU: document.getElementById("stopGPU")
};

// Состояние приложения
const state = {
  connected: false,
  aiModule: null,
  gpuModule: null,
  gpuRunning: false,
  aiLoading: false
};

// Вывод сообщений
function message(text, type = "normal") {
  if (!elements.chat) return;

  const item = document.createElement("div");

  const prefixes = {
    normal: "",
    error: "❌ ",
    success: "✓ ",
    system: "⚙️ "
  };

  item.textContent = (prefixes[type] || "") + String(text);
  item.style.whiteSpace = "pre-wrap";
  item.style.overflowWrap = "anywhere";
  item.style.marginBottom = "8px";

  elements.chat.appendChild(item);
  elements.chat.scrollTop = elements.chat.scrollHeight;
}

// Статус приложения
function setStatus(text) {
  if (elements.status) {
    elements.status.textContent = text;
  }
}

// Индикатор загрузки
function loading(percent, stage) {
  if (elements.loadingPanel) {
    elements.loadingPanel.style.display = "block";
  }

  const value = Math.max(0, Math.min(100, Number(percent) || 0));

  if (elements.loadingPercent) {
    elements.loadingPercent.textContent = value + "%";
  }

  if (elements.loadingFill) {
    elements.loadingFill.style.width = value + "%";
  }

  if (elements.loadingStage) {
    elements.loadingStage.textContent = stage || "Выполнение...";
  }
}

function hideLoading() {
  if (elements.loadingPanel) {
    elements.loadingPanel.style.display = "none";
  }
}

function showError(error, title = "Ошибка") {
  const text = error?.message || String(error);
  message(`${title}: ${text}`, "error");
  setStatus(title);
  hideLoading();
}

// Загрузка AI-модуля
async function getAI() {
  if (!state.aiModule) {
    message("Подключаю AI-модуль...", "system");

    state.aiModule = await import(AI_MODULE);

    message("AI-модуль подключён.", "success");
  }

  return state.aiModule;
}

// Загрузка GPU-модуля
async function getGPU() {
  if (!state.gpuModule) {
    message("Подключаю GPU-модуль...", "system");

    state.gpuModule = await import(GPU_MODULE);

    if (typeof state.gpuModule.default !== "function") {
      throw new Error("Функция testGPU не найдена.");
    }

    message("GPU-модуль подключён.", "success");
  }

  return state.gpuModule;
}

// Подключение системы
async function connectPhone() {
  if (state.connected) {
    message("Система уже подключена.");
    return;
  }

  state.connected = true;

  setStatus("Система подключена");

  message("Подключение выполнено.", "success");
  message("PHONE CONTROL готов к работе.", "system");
}

// Проверка AI-модуля
async function checkAI() {
  try {
    message("Проверяю AI-модуль...", "system");

    const ai = await getAI();

    const requiredFunctions = [
      "loadModel",
      "unloadModel",
      "stopGeneration",
      "generate",
      "getStatus",
      "checkModel"
    ];

    let passed = 0;

    for (const name of requiredFunctions) {
      const available = typeof ai[name] === "function";

      message(
        `${available ? "✓" : "✗"} ${name}: ${available ? "доступна" : "не найдена"}`
      );

      if (available) passed++;
    }

    message(
      `Проверка AI завершена: ${passed}/${requiredFunctions.length}`,
      passed === requiredFunctions.length ? "success" : "error"
    );

  } catch (error) {
    showError(error, "Ошибка проверки AI");
  }
}

// Загрузка AI
async function loadAI() {
  if (state.aiLoading) {
    message("AI уже загружается.");
    return;
  }

  state.aiLoading = true;

  try {
    const ai = await getAI();

    if (typeof ai.loadModel !== "function") {
      throw new Error("loadModel не найдена.");
    }

    message("Запрос на загрузку AI-модели...", "system");

    loading(10, "Подготовка AI-модуля...");

    const result = await ai.loadModel();

    if (result === false) {
      message("Загрузка модели не выполнена.", "error");
    } else {
      message(
        typeof result === "string"
          ? result
          : "Команда загрузки передана AI-модулю.",
        "success"
      );
    }

  } catch (error) {
    showError(error, "Ошибка загрузки AI");
  } finally {
    state.aiLoading = false;
    hideLoading();
  }
}

// Выгрузка AI
async function unloadAI() {
  try {
    const ai = await getAI();

    if (typeof ai.unloadModel !== "function") {
      throw new Error("unloadModel не найдена.");
    }

    const result = await ai.unloadModel();

    message(
      result ?? "Команда выгрузки передана AI-модулю.",
      "success"
    );

  } catch (error) {
    showError(error, "Ошибка выгрузки AI");
  }
}

// Остановка AI
async function stopAI() {
  try {
    const ai = await getAI();

    if (typeof ai.stopGeneration !== "function") {
      throw new Error("stopGeneration не найдена.");
    }

    const result = await ai.stopGeneration();

    message(
      result ?? "Команда остановки отправлена.",
      "success"
    );

  } catch (error) {
    showError(error, "Ошибка остановки AI");
  }
}

// Проверка памяти
function checkMemory() {
  message("ПРОВЕРКА ПАМЯТИ", "system");

  if (navigator.deviceMemory) {
    message(
      `Оценка памяти устройства: ${navigator.deviceMemory} GB`
    );
  } else {
    message("navigator.deviceMemory недоступен.");
  }

  if (performance.memory) {
    const memory = performance.memory;

    message(
      `Используется JS heap: ${(memory.usedJSHeapSize / 1048576).toFixed(2)} MB`
    );

    message(
      `Размер JS heap: ${(memory.totalJSHeapSize / 1048576).toFixed(2)} MB`
    );

    message(
      `Лимит JS heap: ${(memory.jsHeapSizeLimit / 1048576).toFixed(2)} MB`
    );
  } else {
    message("Подробная информация о JS heap недоступна.");
  }

  message(
    "Важно: эти показатели не показывают точный объём свободной RAM.",
    "system"
  );
}

// GPU TEST 3.0
async function checkGPU() {
  if (state.gpuRunning) {
    message("GPU-тест уже выполняется.");
    return;
  }

  state.gpuRunning = true;

  try {
    setStatus("Выполняется GPU TEST 3.0");

    message("Запускаю GPU TEST 3.0...", "system");

    loading(5, "Подключение GPU...");

    const gpu = await getGPU();

    if (typeof gpu.default !== "function") {
      throw new Error("Функция GPU-теста не найдена.");
    }

    loading(10, "Проверка GPU...");

    const result = await gpu.default();

    hideLoading();

    if (result?.message) {
      message(result.message, result.success ? "success" : "error");
    } else {
      message(
        JSON.stringify(result, null, 2),
        result?.success ? "success" : "error"
      );
    }

    if (result?.success) {
      setStatus("GPU TEST 3.0 завершён успешно");
    } else {
      setStatus("GPU TEST 3.0 завершён с ошибками");
    }

  } catch (error) {
    showError(error, "ОШИБКА GPU");
  } finally {
    state.gpuRunning = false;
    hideLoading();
  }
}

// Остановка GPU-теста
async function stopGPU() {
  try {
    if (!state.gpuModule) {
      message("GPU-модуль ещё не загружен.");
      return;
    }

    if (typeof state.gpuModule.stopTest !== "function") {
      throw new Error("Функция stopTest не найдена.");
    }

    message("Отправляю команду остановки GPU-теста...", "system");

    const result = await state.gpuModule.stopTest();

    message(result ?? "Команда остановки отправлена.", "success");

  } catch (error) {
    showError(error, "Ошибка остановки GPU");
  }
}

// Команды через поле ввода
async function sendMessage() {
  if (!elements.command) return;

  const text = elements.command.value.trim();

  if (!text) return;

  message("Вы: " + text);
  elements.command.value = "";

  const command = text.toLowerCase();

  try {
    if (command === "подключить" || command === "connect") {
      await connectPhone();
    } else if (command === "gpu" || command === "проверка gpu") {
      await checkGPU();
    } else if (command === "stop gpu" || command === "остановить gpu") {
      await stopGPU();
    } else if (command === "память" || command === "memory") {
      checkMemory();
    } else if (command === "проверка ai" || command === "check ai") {
      await checkAI();
    } else if (command === "загрузить ai" || command === "load ai") {
      await loadAI();
    } else if (command === "выгрузить ai" || command === "unload ai") {
      await unloadAI();
    } else if (command === "стоп ai" || command === "stop ai") {
      await stopAI();
    } else if (command === "помощь" || command === "help") {
      message(
        "Доступные команды:\n" +
        "подключить\n" +
        "gpu\n" +
        "stop gpu\n" +
        "память\n" +
        "проверка ai\n" +
        "загрузить ai\n" +
        "выгрузить ai\n" +
        "стоп ai"
      );
    } else {
      message("Неизвестная команда. Напиши «помощь».");
    }
  } catch (error) {
    showError(error, "Ошибка команды");
  }
}

// Подключение обработчиков
function initialize() {
  message(`PHONE CONTROL ${APP_VERSION} запущен.`, "success");
  message("Система управления подключена.", "system");
  message("Ожидаю команд...");

  const handlers = [
    [elements.connect, connectPhone],
    [elements.loadAI, loadAI],
    [elements.unloadAI, unloadAI],
    [elements.stopAI, stopAI],
    [elements.checkAI, checkAI],
    [elements.memory, checkMemory],
    [elements.gpu, checkGPU],
    [elements.stopGPU, stopGPU],
    [elements.sendButton, sendMessage]
  ];

  for (const [element, handler] of handlers) {
    if (element) {
      element.addEventListener("click", () => {
        Promise.resolve(handler()).catch(error => {
          showError(error);
        });
      });
    }
  }

  if (elements.command) {
    elements.command.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        event.preventDefault();
        sendMessage();
      }
    });
  }

  setStatus("PHONE CONTROL готов");
}

// Глобальная обработка ошибок
window.addEventListener("error", event => {
  message(
    `JavaScript: ${event.message || "Неизвестная ошибка"}`,
    "error"
  );
});

window.addEventListener("unhandledrejection", event => {
  const reason = event.reason?.message || String(event.reason);

  message(`Асинхронная ошибка: ${reason}`, "error");
});

// Запуск
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialize, {
    once: true
  });
} else {
  initialize();
}
