
async function testGPU() {
  if (!navigator.gpu) {
    return {
      success: false,
      message: "WebGPU не поддерживается"
    };
  }

  try {
    const adapter = await navigator.gpu.requestAdapter();

    if (!adapter) {
      throw new Error("GPU adapter не найден");
    }

    const device = await adapter.requestDevice();

    console.log("PHONE CONTROL GPU TEST");
    console.log("Adapter:", adapter);
    console.log("Device:", device);

    return {
      success: true,
      message: "WebGPU успешно запущен!"
    };

  } catch (error) {
    return {
      success: false,
      message: error.message
    };
  }
}

export default testGPU;
