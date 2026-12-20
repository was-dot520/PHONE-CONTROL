
class AIRouter {
  constructor() {
    this.provider = null;
    this.model = null;
    this.connected = false;
  }

  setProvider(provider, model) {
    this.provider = provider;
    this.model = model;
    this.connected = true;
  }

  getStatus() {
    return {
      connected: this.connected,
      provider: this.provider,
      model: this.model
    };
  }

  async sendMessage(message) {
    if (!message || !message.trim()) {
      throw new Error("Сообщение пустое");
    }

    if (!this.connected) {
      throw new Error("ИИ-модель не подключена");
    }

    return {
      success: false,
      message: "Провайдер пока не реализован",
      input: message
    };
  }
}

const aiRouter = new AIRouter();

export default aiRouter;
