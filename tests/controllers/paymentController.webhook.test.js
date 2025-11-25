const request = require('supertest');
const app = require('../../server');
const Payment = require('../../models/payment.model');
const Audit = require('../../models/audit.model');
const crypto = require('crypto');

describe('Payment webhooks (controller)', () => {
  test('mobilepay webhook requires valid signature and completes payment', async () => {
    // create pending payment
    const payment = await Payment.create({
      billing: new (require('mongoose').Types.ObjectId)(),
      patient: new (require('mongoose').Types.ObjectId)(),
      amount: 50,
      currency: 'USD',
      method: 'mobilepay',
      status: 'pending',
      providerData: { paymentId: 'WEBHOOK-MPAY-1' }
    });

    const payload = { payment_id: 'WEBHOOK-MPAY-1', status: 'completed' };
    const secret = process.env.MOBILEPAY_SECRET || 'mobilepay_default_secret';
    const sig = crypto.createHmac('sha256', secret).update(JSON.stringify(payload)).digest('hex');

    const res = await request(app)
      .post('/api/v1/payments/webhook/mobilepay')
      .set('x-mobilepay-signature', sig)
      .send(payload)
      .expect(200);

    expect(res.body.success).toBe(true);

    const saved = await Payment.findById(payment._id);
    expect(saved.status).toBe('completed');

    const audits = await Audit.find({ resourceType: 'Payment', resourceId: saved._id });
    expect(audits.length).toBeGreaterThanOrEqual(1);

    // POST the same webhook again — should be ignored (idempotent)
    const res2 = await request(app)
      .post('/api/v1/payments/webhook/mobilepay')
      .set('x-mobilepay-signature', sig)
      .send(payload)
      .expect(200);

    const auditsAfter = await Audit.find({ resourceType: 'Payment', resourceId: saved._id });
    // Should not create additional audit entries for duplicate webhook
    expect(auditsAfter.length).toBe(audits.length);
  });

  test('mpesa webhook processes callback and creates audit', async () => {
    const checkoutId = 'WEBHOOK-CHK-1';
    const payment = await Payment.create({
      billing: new (require('mongoose').Types.ObjectId)(),
      patient: new (require('mongoose').Types.ObjectId)(),
      amount: 80,
      currency: 'USD',
      method: 'mpesa',
      status: 'pending',
      providerData: { checkoutRequestId: checkoutId }
    });

    const webhook = {
      Body: {
        stkCallback: {
          ResultCode: 0,
          CheckoutRequestID: checkoutId,
          CallbackMetadata: {
            Item: [ { Name: 'Amount', Value: 80 }, { Name: 'MpesaReceiptNumber', Value: 'MPESA-9876' } ]
          }
        }
      }
    };

    const res = await request(app)
      .post('/api/v1/payments/webhook/mpesa')
      .send(webhook)
      .expect(200);

    // M-Pesa returns ResultCode 0 pattern
    const saved = await Payment.findById(payment._id);
    expect(saved.status).toBe('completed');
    expect(saved.transactionId).toBe('MPESA-9876');

    const audits = await Audit.find({ resourceType: 'Payment', resourceId: saved._id });
    expect(audits.length).toBeGreaterThanOrEqual(1);

    // repeat the same webhook to ensure idempotency
    await request(app)
      .post('/api/v1/payments/webhook/mpesa')
      .send(webhook)
      .expect(200);

    const auditsAfter = await Audit.find({ resourceType: 'Payment', resourceId: saved._id });
    expect(auditsAfter.length).toBe(audits.length);
  });
});
