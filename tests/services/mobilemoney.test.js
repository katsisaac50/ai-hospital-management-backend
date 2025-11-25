const mobileMoneyService = require('../../services/mobileMoneyService');

describe('MobileMoney Service (mock)', () => {
  test('initiatePayment returns checkoutRequestId and merchantRequestId', async () => {
    const result = await mobileMoneyService.initiatePayment('mpesa', '+254700000000', 200, 'INV-100');
    expect(result).toHaveProperty('checkoutRequestId');
    expect(result).toHaveProperty('merchantRequestId');
    expect(result.phoneNumber).toBe('+254700000000');
    expect(result.amount).toBe(200);
  });

  test('validateWebhookSignature returns a boolean', () => {
    const ok = mobileMoneyService.validateWebhookSignature({ 'x-signature': 'abc' }, { body: 'x' });
    expect(typeof ok).toBe('boolean');
  });
});
