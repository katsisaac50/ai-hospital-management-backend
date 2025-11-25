const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongodb;

// Start in-memory MongoDB and connect mongoose
(async () => {
  if (!process.env.MONGO_URI) {
    mongodb = await MongoMemoryServer.create();
    process.env.MONGO_URI = mongodb.getUri();
  }

  await mongoose.connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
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
})();
