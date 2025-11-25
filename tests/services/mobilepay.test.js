const mobilePayService = require('../../services/mobilepayService');

describe('MobilePay Service (mock)', () => {
  test('createPayment returns id, redirectUrl and qrCode', async () => {
    const result = await mobilePayService.createPayment(100, 'ORDER-1', 'Test payment');
    expect(result).toHaveProperty('paymentId');
    expect(result).toHaveProperty('redirectUrl');
    expect(result).toHaveProperty('qrCode');
    expect(result.amount).toBe(100);
  });

  test('createRefund returns refund object', async () => {
    const refund = await mobilePayService.createRefund('MPAY-123', 50);
    expect(refund).toHaveProperty('id');
    expect(refund.paymentId).toBe('MPAY-123');
    expect(refund.amount).toBe(50);
  });

  test('validateWebhookSignature returns boolean (mock)', () => {
    const valid = mobilePayService.validateWebhookSignature({ 'x-mobilepay-signature': 'invalid' }, { hello: 'world' });
    expect(typeof valid).toBe('boolean');
  });
});
