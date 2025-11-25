const mongoose = require('mongoose');

describe('Model index sanity checks', () => {
  test('Payment model does not drop duplicate indexes', async () => {
    const Payment = require('../../models/payment.model');
    const dropped = await Payment.syncIndexes();
    expect(Array.isArray(dropped)).toBe(true);
    // Should not drop previously created indexes (empty array indicates nothing dropped)
    expect(dropped.length).toBe(0);
  });

  test('Claim model does not drop duplicate indexes', async () => {
    const Claim = require('../../models/claim.model');
    const dropped = await Claim.syncIndexes();
    expect(Array.isArray(dropped)).toBe(true);
    expect(dropped.length).toBe(0);
  });
});
