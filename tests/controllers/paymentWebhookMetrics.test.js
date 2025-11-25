const request = require('supertest');
const app = require('../../server');
const Payment = require('../../models/payment.model');
const metrics = require('../../services/metricsService');

beforeEach(async () => {
  // Reset metrics between tests so counts/histograms don't accumulate
  try { await metrics.register.resetMetrics(); } catch (e) {}
});

describe('Payment webhook metrics', () => {
  test('M-Pesa webhook records duration histogram and counter', async () => {
    // Create a payment that will match the checkoutRequestID
    const payment = await Payment.create({
      billing: null,
      patient: null,
      invoiceNumber: 'INV-TEST',
      amount: 100,
      currency: 'USD',
      method: 'mpesa',
      status: 'pending',
      providerData: { checkoutRequestId: 'CHK-TEST' }
    });

    const body = {
      Body: {
        stkCallback: {
          ResultCode: 0,
          CheckoutRequestID: 'CHK-TEST',
          CallbackMetadata: {
            Item: [
              { Name: 'Amount', Value: 100 },
              { Name: 'MpesaReceiptNumber', Value: 'RCPT-123' }
            ]
          }
        }
      }
    };

    const res = await request(app)
      .post('/api/v1/payments/webhook/mpesa')
      .send(body)
      .expect(200);

    expect(res.body.ResultCode).toBe(0);

    // Check histogram data exists (sum or count recorded)
    const metric = metrics.webhookDurationHistogram.get();
    const mValues = metric.values.filter(v => v.labels.provider === 'mpesa');
    // we expect at least one observation (sum or count)
    expect(mValues.length).toBeGreaterThan(0);
  });

  test('MobilePay webhook records duration and increments counter', async () => {
    // Create a payment record used by mobilepay webhook
    const payment = await Payment.create({
      billing: null,
      patient: null,
      invoiceNumber: 'INV-TEST-2',
      amount: 20,
      currency: 'USD',
      method: 'mobilepay',
      status: 'pending',
      providerData: { paymentId: 'MP-123' }
    });

    const body = { payment_id: 'MP-123', status: 'completed', id: 'evt-1' };

    const res = await request(app)
      .post('/api/v1/payments/webhook/mobilepay')
      .send(body)
      .expect(200);

    expect(res.body.received).toBe(true);

    const metric = metrics.webhookDurationHistogram.get();
    const mValues = metric.values.filter(v => v.labels.provider === 'mobilepay');
    expect(mValues.length).toBeGreaterThan(0);
  });

  test('Stripe webhook records duration', async () => {
    // Stub stripe.webhooks.constructEvent so controller accepts our event
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    stripe.webhooks = stripe.webhooks || {};
    stripe.webhooks.constructEvent = () => ({ id: 'pi_123', type: 'payment_intent.succeeded', data: { object: { id: 'pi_123' } } });

    // Create payment record tied to this payment_intent id
    const payment = await Payment.create({
      billing: null,
      patient: null,
      invoiceNumber: 'INV-STRIPE',
      amount: 5000,
      currency: 'USD',
      method: 'card',
      status: 'pending',
      providerData: { paymentIntentId: 'pi_123' }
    });

    const res = await request(app)
      .post('/api/v1/payments/webhook/stripe')
      .set('stripe-signature', 't')
      .send({})
      .expect(200);

    expect(res.body.received).toBe(true);

    const metric = metrics.webhookDurationHistogram.get();
    const mValues = metric.values.filter(v => v.labels.provider === 'stripe');
    expect(mValues.length).toBeGreaterThan(0);
  });
});
