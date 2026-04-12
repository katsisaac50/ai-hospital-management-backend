// Lightweight logger used in tests & services when a full logger isn't configured
const debug = process.env.DEBUG_LOGGER === 'true';

function _format(level, args) {
  if (!debug && (level === 'debug' || level === 'silly')) return;
  console[level](...args);
}

module.exports = {
  info: (...args) => _format('log', args),
  warn: (...args) => _format('warn', args),
  error: (...args) => _format('error', args),
  debug: (...args) => _format('debug', args),
};
// Minimal logger stub used by tests & services. Replace with winston in prod
// when necessary.
module.exports = {
  info: (...args) => console.info(...args),
  warn: (...args) => console.warn(...args),
  error: (...args) => console.error(...args),
  debug: (...args) => console.debug(...args),
};
// Thin compatibility adapter so any code requiring ../config/logger works
// — many legacy files expect a logger under config. Re-export the app
// utils logger implementation so tests and services don't crash.
try {
  module.exports = require('../utils/logger');
} catch (e) {
  // Fallback to console if utils/logger is unavailable in some environments
  module.exports = console;
}
