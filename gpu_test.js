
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

    const info = adapter.info || {};
    const limits = adapter.limits;
    const features = [...adapter.features];

    // Проверяем создание GPU-устройства
    device = await adapter.requestDevice();

    const selectedLimits = {
      maxBufferSize: limits.maxBufferSize,
      maxStorageBufferBindingSize:
        limits.maxStorageBufferBindingSize,
      maxComputeWorkgroupStorageSize:
        limits.maxComputeWorkgroupStorageSize,
      maxComputeInvocationsPerWorkgroup:
        limits.maxComputeInvocationsPerWorkgroup,
      maxComputeWorkgroupsPerDimension:
        limits.maxComputeWorkgroupsPerDimension
    };

    const details = [
      "ВОЗМОЖНОСТИ GPU",
      "",
      "Поддерживаемые функции:",
      features.length
        ? features.join(", ")
        : "Список пуст",
      "",
      "ОГРАНИЧЕНИЯ GPU",
      ...Object.entries(selectedLimits).map(
        ([name, value]) => `${name}: ${value}`
      )
    ].join("\n");

    return {
      success: true,
      available: true,
      message:
        "GPU-устройство успешно создано!\n\n" +
        details,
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
