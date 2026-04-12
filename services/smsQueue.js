const Bull = require('bull');
const smsSender = require('./smsSender');
const logger = require('../utils/logger');
const metrics = require('./metricsService');

class SMSQueue {
  constructor() {
    this.queue = null;
  }

  async initialize() {
    // In tests we prefer not to create a real Redis-backed queue. Tests
    // will call addToQueue and expect it to not throw; return early in
    // test environments to avoid creating open handles.
    if (this.queue || process.env.SMS_QUEUE_ENABLED === 'false' || process.env.NODE_ENV === 'test') return;

    this.queue = new Bull('sms', {
      redis: {
        host: process.env.REDIS_HOST || 'localhost',
        port: process.env.REDIS_PORT || 6379
      },
      defaultJobOptions: {
        removeOnComplete: true,
        removeOnFail: false,
        attempts: 3,
        backoff: { type: 'exponential', delay: 1000 }
      }
    });

    this.queue.process(async (job) => {
      try {
        const result = await smsSender.sendDirectly(job.data);
        logger.info(`SMS sent to ${job.data.to}`);
        try { metrics.queueJobCounter.inc({ queue: 'sms', status: 'completed' }); } catch (e) {}
        return result;
      } catch (error) {
        logger.error(`Failed to send SMS to ${job.data.to}:`, error);
        try { metrics.queueJobCounter.inc({ queue: 'sms', status: 'failed' }); } catch (e) {}
        throw error;
      }
    });

    // Track queue activity
    this.queue.on('active', () => {
      try { metrics.queueJobCounter.inc({ queue: 'sms', status: 'active' }); } catch (e) {}
    });
    this.queue.on('waiting', async () => {
      try {
        const counts = await this.queue.getJobCounts();
        const total = Object.values(counts).reduce((a,b)=>a+(b||0),0);
        metrics.queueSizeGauge.set({ queue: 'sms' }, total);
      } catch (e) {}
    });
  }

  async addToQueue(smsOptions) {
    // If we're in tests or queue disabled, return a lightweight fake job
    if (process.env.SMS_QUEUE_ENABLED === 'false' || process.env.NODE_ENV === 'test') {
      return { id: `test-${Date.now()}`, data: smsOptions };
    }

    if (!this.queue) await this.initialize();
    return this.queue.add(smsOptions);
  }

  async close() {
    if (this.queue) {
      try {
        await this.queue.close();
      } catch (e) {}
      this.queue = null;
    }
  }
}

module.exports = new SMSQueue();
