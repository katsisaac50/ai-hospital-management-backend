const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Give Jest a longer timeout so MongoMemoryServer has time to download/start
// on slow CI workers or developer machines.
// Allow longer overall time for slow CI or machines (install + mongod download)
jest.setTimeout(360000);

let mongodb;

// Tests setup hooks must be defined synchronously. Use top-level async
// beforeAll/afterAll so Jest registers them correctly while still awaiting
// async operations inside the hooks.
beforeAll(async () => {
  // Force tests to use an in-memory MongoDB unless explicitly disabled.
  if (process.env.SKIP_INMEMORY !== 'true') {
    // Increase the startup timeout and explicitly configure a stable binary
    // version to avoid flaky downloads on CI.
    // Increase startup timeout (launchTimeout) to allow slow CI/dev workers to
    // download and start the mongod binary.
    mongodb = await MongoMemoryServer.create({
      binary: { version: '6.0.6' },
      instance: { storageEngine: 'ephemeralForTest', launchTimeout: 300000 },
      debug: false,
    });
    process.env.MONGO_URI = mongodb.getUri();
  }

  // Ensure Stripe client is initialized during tests with a safe dummy key
  process.env.STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || 'sk_test_local_dummy_key';

  // Avoid creating Redis-backed queues and background services during unit tests.
  // Force-disable queues explicitly in test runs so modules that are required
  // during tests always observe the test-safe configuration.
  process.env.SMS_QUEUE_ENABLED = 'false';
  process.env.EMAIL_QUEUE_ENABLED = 'false';

  await mongoose.connect(process.env.MONGO_URI);
});

// Clear collections between each test
beforeEach(async () => {
  const collections = Object.keys(mongoose.connection.collections);
  for (const collName of collections) {
    await mongoose.connection.collections[collName].deleteMany({});
  }
});

// Teardown
afterAll(async () => {
  await mongoose.disconnect();
  if (mongodb) await mongodb.stop();
});
