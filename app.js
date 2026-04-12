// Minimal app entrypoint for tests. Some tests require('../app') —
// export the Express app exported by server.js so tests can import it
// without starting the HTTP server.
module.exports = require('./server');
// Small compatibility wrapper for tests that expect `require('../app')`.
// Export the Express app provided by server.js without autostarting the HTTP listener.
const app = require('./server');
module.exports = app;
