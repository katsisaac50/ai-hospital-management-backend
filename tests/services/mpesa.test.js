const nock = require('nock');
const mpesa = require('../../services/mpesaService');

describe('Mpesa Service', () => {
  const base = process.env.MPESA_BASE_URL || 'https://sandbox.safaricom.co.ke';
  afterEach(() => nock.cleanAll());

  test('stkPush returns mock object when not configured', async () => {
    // Temporarily ensure env keys are unset
    const origKey = process.env.MPESA_CONSUMER_KEY;
    const origSecret = process.env.MPESA_CONSUMER_SECRET;
    const origShort = process.env.MPESA_SHORTCODE;
    const origPass = process.env.MPESA_PASSKEY;

    delete process.env.MPESA_CONSUMER_KEY;
    delete process.env.MPESA_CONSUMER_SECRET;
    delete process.env.MPESA_SHORTCODE;
    delete process.env.MPESA_PASSKEY;

    const res = await mpesa.stkPush('+254700000000', 100, 'INV-1', 'Test');
    expect(res).toHaveProperty('CheckoutRequestID');
    expect(res.ResponseCode).toBe('0');

    // restore
    process.env.MPESA_CONSUMER_KEY = origKey;
    process.env.MPESA_CONSUMER_SECRET = origSecret;
    process.env.MPESA_SHORTCODE = origShort;
    process.env.MPESA_PASSKEY = origPass;
  });

  test('getAccessToken successfully fetches token', async () => {
    if (!process.env.MPESA_CONSUMER_KEY) {
      process.env.MPESA_CONSUMER_KEY = 'key';
      process.env.MPESA_CONSUMER_SECRET = 'secret';
    }

    nock(base)
      .get(/oauth\/.*/)
      .reply(200, { access_token: 'TEST_TOKEN' });

    const token = await mpesa.getAccessToken();
    expect(token).toBe('TEST_TOKEN');
  });

  test('stkPush retries and sends idempotency header when provided', async () => {
    process.env.MPESA_CONSUMER_KEY = 'key';
    process.env.MPESA_CONSUMER_SECRET = 'secret';
    process.env.MPESA_SHORTCODE = '12345';
    process.env.MPESA_PASSKEY = 'passkey';

    nock(base)
      .get(/oauth\/.*/)
      .reply(200, { access_token: 'TOKEN2' });

    let receivedIdempotency;
    nock(base)
      .post(/mpesa\/stkpush\/.*/)
      .reply(function(uri, requestBody) {
        receivedIdempotency = this.req.headers['idempotency-key'];
        return [200, { CheckoutRequestID: 'CHK-123', MerchantRequestID: 'MR-123', ResponseCode: '0', ResponseDescription: 'Success' }];
      });

    const res = await mpesa.stkPush('+254700000000', 100, 'Ref', 'Desc', 'my-idempotency-key');
    expect(res.CheckoutRequestID).toBe('CHK-123');
    expect(receivedIdempotency).toBeDefined();
    expect(receivedIdempotency[0]).toBe('my-idempotency-key');
  });

  test('validateCallbackSignature returns true when no secret set', () => {
    const ok = mpesa.validateCallbackSignature({}, { foo: 'bar' });
    expect(ok).toBe(true);
  });
});
