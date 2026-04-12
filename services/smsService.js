const util = require('util');
const smsQueue = require('./smsQueue');
const smsSender = require('./smsSender');
const SMSDelivery = require('../models/smsDelivery.model');
const metrics = require('./metricsService');

class SMSService {
  constructor() {
    // Keep constructor lightweight; read the current environment setting when
    // sending to ensure tests that set env variables at setup time behave
    // deterministically even if the module was required earlier.
  }

  async sendSMS({ to, body, paymentId = null }) {
    if (!to || !body) throw new Error('Invalid SMS parameters');

    let smsRecord = null;
    try {
      // Create SMS delivery record upfront
      smsRecord = await SMSDelivery.create({
        smsId: `temp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        provider: 'twilio',
        phoneNumber: to,
        body,
        status: 'queued',
        paymentId
      });
    } catch (err) {
      const logger = require('../config/logger');
      logger.warn('Failed to create SMS delivery record:', err.message);
    }

    const useQueue = process.env.SMS_QUEUE_ENABLED !== 'false';
    if (useQueue) {
      // enqueue for background processing
      try {
        await smsQueue.addToQueue({ to, body, smsDeliveryId: smsRecord?._id });
        try { metrics.smsCounter.inc({ status: 'queued' }); metrics.smsDeliveryGauge.inc(); } catch (e) {}
        return { queued: true, smsId: smsRecord?._id };
      } catch (err) {
        // fallback to direct send
        const result = await smsSender.sendDirectly({ to, body });
        if (smsRecord && result.sid) {
          smsRecord.smsId = result.sid;
          smsRecord.status = 'sent';
          await smsRecord.save();
          try { metrics.smsCounter.inc({ status: 'sent' }); } catch (e) {}
        }
        return result;
      }
    }

    // Direct send
    const result = await smsSender.sendDirectly({ to, body });
    if (smsRecord && result.sid) {
      smsRecord.smsId = result.sid;
      smsRecord.status = 'sent';
      await smsRecord.save();
      try { metrics.smsCounter.inc({ status: 'sent' }); } catch (e) {}
    }
    return result;
  }
}

module.exports = new SMSService();
