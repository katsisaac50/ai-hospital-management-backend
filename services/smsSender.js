const twilio = (() => {
  try { return require('twilio'); } catch (err) { return null; }
})();

class SMSSender {
  constructor() {
    this.client = null;
    if (twilio && process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
      this.client = new twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    }
  }

  // Low-level send used by the queue processor
  async sendDirectly({ to, body }) {
    if (this.client) {
      const res = await this.client.messages.create({
        from: process.env.TWILIO_FROM_NUMBER,
        to,
        body
      });
      return res;
    }

    // Fallback: log and return mock
    console.log('[SMS DIRECT MOCK] to:', to, 'body:', body);
    return { sid: `MOCK-SMS-${Date.now()}`, to, body, status: 'sent' };
  }
}

module.exports = new SMSSender();
