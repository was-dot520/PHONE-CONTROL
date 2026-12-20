
import testGPU from "./gpu_test.js?v=3";

const status = document.getElementById("status");
const chat = document.getElementById("chat");
const input = document.getElementById("command");

const sendButton = document.getElementById("sendButton");
const connectButton = document.getElementById("connectButton");

const loadingPanel = document.getElementById("loadingPanel");
const loadingPercent = document.getElementById("loadingPercent");
const loadingFill = document.getElementById("loadingFill");
const loadingStage = document.getElementById("loadingStage");

let aiModule = null;
let aiLoading = false;
let gpuChecking = false;

// --------------------------------------------------
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// --------------------------------------------------

function setStatus(message) {
  if (status) {
    status.textContent = message;
  }
}

function addMessage(message, type = "system") {
  if (!chat) return;

  const element = document.createElement("div");

  element.className = `message ${type}`;
  element.textContent = String(message);

  chat.appendChild(element);
  chat.scrollTop = chat.scrollHeight;
}

function setLoading(percent, message) {
  const value = Math.max(0, Math.min(100, percent));

  if (loadingPanel) {
    loadingPanel.style.display = "block";
  }

  if (loadingPercent) {
    loadingPercent.textContent = `${value}%`;
  }

  if (loadingFill) {
    loadingFill.style.width = `${value}%`;
  }

  if (loadingStage) {
    loadingStage.textContent = message;
  }
}

function hideLoading() {
  if (loadingPanel) {
    loadingPanel.style.display = "none";
  }
}

// --------------------------------------------------
// СОЗДАНИЕ КНОПОК
// --------------------------------------------------

function createButton(id, text) {
  let button = document.getElementById(id);

  if (button) return button;

  button = document.createElement("button");
  button.id = id;
  button.textContent = text;

  button.style.margin = "5px";
  button.style.padding = "10px";
  button.style.borderRadius = "8px";
  button.style.cursor = "pointer";

  const container =
    connectButton?.parentElement ||
    sendButton?.parentElement ||
    document.body;

  container.appendChild(button);

  return button;
}

const loadButton = createButton(
  "loadAIButton",
  "Загрузить ИИ"
);

const unloadButton = createButton(
  "unloadAIButton",
  "Выгрузить ИИ"
);

const stopButton = createButton(
  "stopAIButton",
  "Остановить"
);

const checkAIButton = createButton(
  "checkAIButton",
  "Проверить ИИ-модуль"
);

const memoryButton = createButton(
  "memoryButton",
  "Проверить память"
);

const gpuButton = createButton(
  "gpuButton",
  "Проверить GPU"
);

// --------------------------------------------------
// КОМПЛЕКСНАЯ ПРОВЕРКА GPU
// --------------------------------------------------

async function checkGPU() {
  if (gpuChecking) {
    addMessage("Проверка GPU уже выполняется.");
    return;
  }

  gpuChecking = true;
  gpuButton.disabled = true;

  addMessage("Запускаю комплексную проверку GPU...");

  try {
    const result = await testGPU();

    addMessage(result.message);

    if (result.gpu) {
      addMessage("GPU: " + result.gpu);
    }

    if (result.vendor) {
      addMessage("Производитель: " + result.vendor);
    }

    if (result.success) {
      addMessage("Комплексная проверка завершена успешно.");
    } else {
      addMessage("Комплексная проверка завершена с ошибками.");
    }

  } catch (error) {
    addMessage(
      "Ошибка проверки GPU: " + error.message
    );

  } finally {
    gpuChecking = false;
    gpuButton.disabled = false;
  }
}

// --------------------------------------------------
// ПРОВЕРКА ПАМЯТИ
// --------------------------------------------------

function checkMemory() {
  addMessage("Проверяю информацию о памяти...");

  if (navigator.deviceMemory) {
    addMessage(
      "Оценка общей RAM: " +
      navigator.deviceMemory +
      " ГБ"
    );
  } else {
    addMessage("Объём RAM браузеру неизвестен.");
  }

  if (
    performance.memory &&
    performance.memory.jsHeapSizeLimit
  ) {
    const limit =
      performance.memory.jsHeapSizeLimit /
      1024 /
      1024;

    addMessage(
      "Лимит JavaScript Heap: " +
      Math.round(limit) +
      " МБ"
    );
  } else {
    addMessage(
      "Информация о JavaScript Heap недоступна."
    );
  }

  addMessage(
    "Эти значения не показывают свободную RAM."
  );
}

// --------------------------------------------------
// ПРОВЕРКА ИИ-МОДУЛЯ
// --------------------------------------------------

async function checkAIModule() {
  addMessage("Проверяю ИИ-модуль...");

  try {
    const module = await import("./ai_model.js?v=2");

    const requiredFunctions = [
      "loadModel",
      "askAI",
      "stopGeneration",
      "unloadModel",
      "isModelLoaded",
      "setProgressCallback"
    ];

    const missing = requiredFunctions.filter(
      name => typeof module[name] !== "function"
    );

    if (missing.length > 0) {
      addMessage(
        "Не найдены функции: " +
        missing.join(", ")
      );
      return;
    }

    aiModule = module;

    addMessage("✓ ai_model.js подключён.");
    addMessage("✓ Все 6 функций найдены.");
    addMessage("✓ Веса модели не загружались.");

  } catch (error) {
    addMessage(
      "Ошибка ИИ-модуля: " + error.message
    );
  }
}

// --------------------------------------------------
// ЗАГРУЗКА ИИ
// --------------------------------------------------

async function loadAI() {
  if (aiLoading) {
    addMessage("Загрузка уже выполняется.");
    return;
  }

  if (aiModule?.isModelLoaded()) {
    addMessage("ИИ уже загружен.");
    return;
  }

  aiLoading = true;
  loadButton.disabled = true;

  try {
    if (!aiModule) {
      aiModule = await import("./ai_model.js?v=2");
    }

    aiModule.setProgressCallback(data => {
      const percent =
        typeof data.progress === "number"
          ? data.progress
          : 0;

      setLoading(
        percent,
        data.status || "Подготовка модели..."
      );
    });

    setLoading(0, "Начинаю загрузку ИИ...");

    addMessage("Начинаю загрузку SmolLM2 135M...");

    await aiModule.loadModel();

    addMessage("ИИ успешно загружен!");

    setLoading(100, "Модель готова!");

  } catch (error) {
    hideLoading();

    addMessage(
      "Ошибка загрузки: " + error.message
    );

  } finally {
    aiLoading = false;
    loadButton.disabled = false;
  }
}

// --------------------------------------------------
// ВЫГРУЗКА ИИ
// --------------------------------------------------

async function unloadAI() {
  if (!aiModule) {
    addMessage("ИИ-модуль ещё не подключён.");
    return;
  }

  try {
    await aiModule.unloadModel();

    hideLoading();

    addMessage("ИИ выгружен.");

  } catch (error) {
    addMessage(
      "Ошибка выгрузки: " + error.message
    );
  }
}

// --------------------------------------------------
// ОСТАНОВКА ГЕНЕРАЦИИ
// --------------------------------------------------

function stopAI() {
  if (!aiModule) {
    addMessage("ИИ-модуль ещё не подключён.");
    return;
  }

  aiModule.stopGeneration();

  addMessage(
    "Отправлен запрос на остановку генерации."
  );
}

// --------------------------------------------------
// ОТПРАВКА СООБЩЕНИЙ
// --------------------------------------------------

async function sendMessage() {
  if (!input) return;

  const message = input.value.trim();

  if (!message) return;

  addMessage(message, "user");

  input.value = "";

  if (!aiModule || !aiModule.isModelLoaded()) {
    addMessage("Сначала загрузи ИИ.");
    return;
  }

  try {
    addMessage("Лара формирует ответ...");

    const answer = await aiModule.askAI(message);

    addMessage(answer, "assistant");

  } catch (error) {
    addMessage(
      "Ошибка ответа: " + error.message
    );
  }
}

// --------------------------------------------------
// ПОДКЛЮЧЕНИЕ ТЕЛЕФОНА
// --------------------------------------------------

function connect() {
  addMessage(
    "Подключение телефона пока не реализовано."
  );
}

// --------------------------------------------------
// ОБРАБОТЧИКИ СОБЫТИЙ
// --------------------------------------------------

if (sendButton) {
  sendButton.addEventListener(
    "click",
    sendMessage
  );
}

if (input) {
  input.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      sendMessage();
    }
  });
}

if (connectButton) {
  connectButton.addEventListener(
    "click",
    connect
  );
}

loadButton.addEventListener("click", loadAI);
unloadButton.addEventListener("click", unloadAI);
stopButton.addEventListener("click", stopAI);

checkAIButton.addEventListener(
  "click",
  checkAIModule
);

memoryButton.addEventListener(
  "click",
  checkMemory
);

gpuButton.addEventListener(
  "click",
  checkGPU
);

// --------------------------------------------------
// ЗАПУСК PHONE CONTROL
// --------------------------------------------------

hideLoading();

setStatus("PHONE CONTROL 1.0.0");

addMessage("PHONE CONTROL запущен.");
addMessage("Ожидаю команду...");
