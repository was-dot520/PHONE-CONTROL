
async function testGPU() {
  let device = null;

  try {
    if (!navigator.gpu) {
      throw new Error("WebGPU недоступен");
    }

    const adapter = await navigator.gpu.requestAdapter();

    if (!adapter) {
      throw new Error("GPU-адаптер не найден");
    }

    device = await adapter.requestDevice();

    const info = adapter.info || {};

    return {
      success: true,
      available: true,
      message: "GPU-устройство успешно создано!",
      gpu: info.description || "Название недоступно",
      vendor: info.vendor || "Неизвестен"
    };

  } catch (error) {
    return {
      success: false,
      available: false,
      message: "Ошибка GPU: " + error.message
    };

  } finally {
    if (device) {
      device.destroy();
    }
  }
}

export default testGPU;
