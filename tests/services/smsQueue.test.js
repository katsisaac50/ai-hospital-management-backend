const smsQueue = require('../../services/smsQueue');
const smsSender = require('../../services/smsSender');

describe('SMS Queue & Sender (mock)', () => {
  test('smsSender.sendDirectly returns mock when Twilio not configured', async () => {
    const res = await smsSender.sendDirectly({ to: '+1234567890', body: 'Hi' });
    expect(res).toHaveProperty('sid');
  });

  test('smsQueue.addToQueue enqueues successfully (initializes queue)', async () => {
    // We don't actually process Redis in the test environment, but addToQueue should not throw
    const job = await smsQueue.addToQueue({ to: '+1234567890', body: 'Test' });
    expect(job).toBeDefined();
  });
});
