const axios = require('axios');
const crypto = require('crypto');

class MpesaService {
  constructor() {
    this.base = process.env.MPESA_BASE_URL || 'https://sandbox.safaricom.co.ke';
    this.oauthPath = process.env.MPESA_OAUTH_PATH || '/oauth/v1/generate?grant_type=client_credentials';
    this.stkPath = process.env.MPESA_STK_PATH || '/mpesa/stkpush/v1/processrequest';
    this.consumerKey = process.env.MPESA_CONSUMER_KEY;
    this.consumerSecret = process.env.MPESA_CONSUMER_SECRET;
    this.shortCode = process.env.MPESA_SHORTCODE || process.env.MPESA_BUSINESS_SHORTCODE;
    this.passKey = process.env.MPESA_PASSKEY;

    // Retry config
    this.maxRetries = Number(process.env.MPESA_MAX_RETRIES || 3);
    this.requestTimeout = Number(process.env.MPESA_REQUEST_TIMEOUT_MS || 10000);
  }

  async getAccessToken() {
    if (!this.consumerKey || !this.consumerSecret) {
      return null; // allow fallback to mock in dev/test
    }

    const tokenUrl = `${this.base}${this.oauthPath}`;
    const auth = Buffer.from(`${this.consumerKey}:${this.consumerSecret}`).toString('base64');

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        const res = await axios.get(tokenUrl, {
          headers: { Authorization: `Basic ${auth}` },
          timeout: this.requestTimeout
        });
        return res.data.access_token;
      } catch (err) {
        if (attempt === this.maxRetries) {
          throw new Error(`Failed to get M-Pesa access token: ${err.message}`);
        }
        await new Promise(r => setTimeout(r, 200 * attempt));
      }
    }
  }

  // Perform an STK Push with idempotency support. Returns provider response.
  async stkPush(phoneNumber, amount, accountReference = 'Account', transactionDesc = 'Payment', idempotencyKey = null) {
    // If not configured, return a mock response compatible with our processing
    if (!this.shortCode || !this.passKey || !this.consumerKey || !this.consumerSecret) {
      const checkout = `CHK-MPESA-${Date.now()}-${Math.random().toString(36).slice(2,6)}`;
      return {
        CheckoutRequestID: checkout,
        MerchantRequestID: `MR-${checkout}`,
        ResponseCode: '0',
        ResponseDescription: 'Success (mock)'
      };
    }

    const token = await this.getAccessToken();
    if (!token) throw new Error('M-Pesa credentials not configured');

    const timestamp = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 14);
    const password = Buffer.from(`${this.shortCode}${this.passKey}${timestamp}`).toString('base64');

    const payload = {
      BusinessShortCode: this.shortCode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: Math.round(amount),
      PartyA: phoneNumber,
      PartyB: this.shortCode,
      PhoneNumber: phoneNumber,
      CallBackURL: process.env.MPESA_CALLBACK_URL || `${process.env.API_URL || 'http://localhost:5000'}/api/v1/payments/webhook/mpesa`,
      AccountReference: accountReference,
      TransactionDesc: transactionDesc
    };

    const url = `${this.base}${this.stkPath}`;

    const headers = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;

    // Retry the request with exponential backoff on recoverable errors
    let lastErr;
    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        const res = await axios.post(url, payload, {
          headers,
          timeout: this.requestTimeout
        });
        return res.data;
      } catch (err) {
        lastErr = err;
        const status = err.response?.status;
        // For client errors (4xx) don't retry except 429
        if (status && status >= 400 && status < 500 && status !== 429) {
          break;
        }
        if (attempt < this.maxRetries) {
          await new Promise(r => setTimeout(r, 250 * attempt));
          continue;
        }
      }
    }

    const errMessage = lastErr?.response?.data || lastErr?.message || 'Unknown error';
    throw new Error(`STK push failed: ${JSON.stringify(errMessage)}`);
  }

  validateCallbackSignature(headers, body) {
    const secret = process.env.MPESA_CALLBACK_SECRET;
    if (!secret) return true;

    const signature = headers['x-mpesa-signature'] || headers['x-signature'];
    if (!signature) return false;
    try {
      const computed = crypto.createHmac('sha256', secret).update(JSON.stringify(body)).digest('hex');
      return computed === signature;
    } catch (err) {
      return false;
    }
  }
}

module.exports = new MpesaService();
