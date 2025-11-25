const smsService = require('../../services/smsService');

describe('SMS Service (mock or Twilio)', () => {
  test('sendSMS returns object with sid when mocked', async () => {
    const res = await smsService.sendSMS({ to: '+1234567890', body: 'Hello test' });
    expect(res).toBeDefined();
    expect(res).toHaveProperty('sid');
  });
});
