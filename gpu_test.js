
async function testGPU() {
  try {
    if (!navigator.gpu) {
      return {
        success: false,
        available: false,
        message: "WebGPU не поддерживается браузером."
      };
    }

    const adapter = await navigator.gpu.requestAdapter();

    if (!adapter) {
      return {
        success: false,
        available: false,
        message: "WebGPU найден, но адаптер GPU недоступен."
      };
    }

    const info = adapter.info || {};

    return {
      success: true,
      available: true,
      message: "WebGPU успешно обнаружен!",
      gpu: info.description || info.device || "Информация недоступна",
      vendor: info.vendor || "Неизвестен"
    };

  } catch (error) {
    return {
      success: false,
      available: false,
      message: "Ошибка проверки WebGPU: " + error.message
    };
  }
}

export default testGPU;
