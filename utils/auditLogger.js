const Audit = require('../models/audit.model');

/**
 * log audit entry
 * params: { userId, action, resourceType, resourceId, before, after, req, meta }
 */
async function logAudit({ userId, action, resourceType, resourceId, before, after, req, meta }) {
  try {
    await Audit.create({
      user: userId,
      action,
      resourceType,
      resourceId,
      before,
      after,
      ip: req?.headers?.['x-forwarded-for'] || req?.ip || req?.connection?.remoteAddress,
      userAgent: req?.headers?.['user-agent'],
      meta,
    });
  } catch (err) {
    // Non-fatal: log and continue
    console.error('Failed to write audit log', err);
  }
}

module.exports = { log: logAudit };
