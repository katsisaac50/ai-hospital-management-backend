const request = require('supertest');
const app = require('../../server');
const SMSDelivery = require('../../models/smsDelivery.model');
const crypto = require('crypto');

beforeAll(() => {
  process.env.TWILIO_AUTH_TOKEN = 'testtoken';
  process.env.TWILIO_WEBHOOK_URL = 'http://localhost:3000/api/v1/notifications/sms/webhook';
});

describe('SMS Webhook', () => {
  test('accepts valid Twilio webhook and creates SMSDelivery record', async () => {
    const body = {
      MessageSid: 'SM123456789',
      MessageStatus: 'delivered',
      ErrorCode: '',
      ErrorMessage: '',
      From: '+12345',
      To: '+254700000000'
    };

    // compute signature as controller expects
    const params = new URLSearchParams();
    Object.entries(body).forEach(([k, v]) => params.append(k, v));
    const signature = crypto.createHmac('sha1', process.env.TWILIO_AUTH_TOKEN).update(process.env.TWILIO_WEBHOOK_URL + params.toString()).digest('base64');

    const res = await request(app)
      .post('/api/v1/notifications/sms/webhook')
      .set('x-twilio-signature', signature)
      .send(body)
      .expect(200);

    expect(res.body.success).toBe(true);

    const rec = await SMSDelivery.findOne({ smsId: 'SM123456789' });
    expect(rec).toBeTruthy();
    expect(rec.status).toBe('delivered');
  });

  test('rejects invalid signature', async () => {
    const body = { MessageSid: 'SM-INV', MessageStatus: 'failed', From: '+1', To: '+2' };
    const res = await request(app)
      .post('/api/v1/notifications/sms/webhook')
      .set('x-twilio-signature', 'invalid')
      .send(body)
      .expect(403);

    expect(res.body.error).toBe('Invalid signature');
  });
});
