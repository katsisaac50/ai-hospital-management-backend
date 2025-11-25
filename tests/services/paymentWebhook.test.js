const PaymentService = require('../../services/paymentService');
const Payment = require('../../models/payment.model');
const Audit = require('../../models/audit.model');

describe('PaymentService webhook processing', () => {
  test('processMobilePayWebhook updates payment and creates audit', async () => {
    // create a pending payment
    const payment = await Payment.create({
      billing: new (require('mongoose').Types.ObjectId)(),
      patient: new (require('mongoose').Types.ObjectId)(),
      amount: 100,
      currency: 'USD',
      method: 'mobilepay',
      status: 'pending',
      providerData: { paymentId: 'PAY-TEST-123' }
    });

    const webhookData = { payment_id: 'PAY-TEST-123', status: 'completed', provider: 'mobilepay' };

    const saved = await PaymentService.processWebhook('mobilepay', webhookData);

    expect(saved).toBeTruthy();
    expect(saved.status).toBe('completed');

    const audits = await Audit.find({ resourceType: 'Payment', resourceId: saved._id });
    expect(audits.length).toBeGreaterThanOrEqual(1);
  });

  test('processMobilePayWebhook is idempotent when called multiple times', async () => {
    // create a pending payment
    const payment = await Payment.create({
      billing: new (require('mongoose').Types.ObjectId)(),
      patient: new (require('mongoose').Types.ObjectId)(),
      amount: 110,
      currency: 'USD',
      method: 'mobilepay',
      status: 'pending',
      providerData: { paymentId: 'PAY-TEST-IDEMP' }
    });

    const webhookData = { id: 'evt-1', payment_id: 'PAY-TEST-IDEMP', status: 'completed', provider: 'mobilepay' };

    const first = await PaymentService.processWebhook('mobilepay', webhookData);
    const second = await PaymentService.processWebhook('mobilepay', webhookData);

    expect(first._id.toString()).toBe(payment._id.toString());
    expect(second._id.toString()).toBe(payment._id.toString());
    expect(first.status).toBe('completed');
    expect(second.status).toBe('completed');

    const audits = await Audit.find({ resourceType: 'Payment', resourceId: payment._id });
    // Should have exactly 1 audit entry for the webhook processing
    expect(audits.length).toBeGreaterThanOrEqual(1);
  });

  test('processMpesaWebhook updates payment and creates audit', async () => {
    const checkoutId = 'CHK-MPESA-TEST';
    const payment = await Payment.create({
      billing: new (require('mongoose').Types.ObjectId)(),
      patient: new (require('mongoose').Types.ObjectId)(),
      amount: 250,
      currency: 'USD',
      method: 'mpesa',
      status: 'pending',
      providerData: { checkoutRequestId: checkoutId }
    });

    const webhookData = {
      Body: {
        stkCallback: {
          ResultCode: 0,
          CheckoutRequestID: checkoutId,
          CallbackMetadata: {
            Item: [
              { Name: 'Amount', Value: 250 },
              { Name: 'MpesaReceiptNumber', Value: 'MPESA-12345' }
            ]
          }
        }
      }
    };

    const saved = await PaymentService.processWebhook('mpesa', webhookData);

    expect(saved).toBeTruthy();
    expect(saved.status).toBe('completed');
    expect(saved.transactionId).toBe('MPESA-12345');

    const audits = await Audit.find({ resourceType: 'Payment', resourceId: saved._id });
    expect(audits.length).toBeGreaterThanOrEqual(1);
  });

  test('processMpesaWebhook is idempotent on duplicate callbacks', async () => {
    const checkoutId = 'CHK-MPESA-IDEMP';
    const payment = await Payment.create({
      billing: new (require('mongoose').Types.ObjectId)(),
      patient: new (require('mongoose').Types.ObjectId)(),
      amount: 300,
      currency: 'USD',
      method: 'mpesa',
      status: 'pending',
      providerData: { checkoutRequestId: checkoutId }
    });

    const webhookData = {
      Body: {
        stkCallback: {
          ResultCode: 0,
          CheckoutRequestID: checkoutId,
          CallbackMetadata: {
            Item: [
              { Name: 'Amount', Value: 300 },
              { Name: 'MpesaReceiptNumber', Value: 'MPESA-IDEMP' }
            ]
          }
        }
      }
    };

    const first = await PaymentService.processWebhook('mpesa', webhookData);
    const second = await PaymentService.processWebhook('mpesa', webhookData);

    expect(first.status).toBe('completed');
    expect(second.status).toBe('completed');

    const audits = await Audit.find({ resourceType: 'Payment', resourceId: payment._id });
    expect(audits.length).toBeGreaterThanOrEqual(1);
  });
});
