const cron = require('node-cron');
const OperatingRoom = require('../models/operatingRoom.model');
const Payment = require('../models/payment.model');
const Billing = require('../models/billing.model');
const CronLog = require('../models/cronLog.model');
const { reindexChatSessions, reindexComponentDocs } = require('../utils/aiReindexer');

// Lazily create Stripe client so tests without STRIPE_SECRET_KEY do not fail
let stripeClientCron;
function getStripe() {
  if (!stripeClientCron) {
    const key = process.env.STRIPE_SECRET_KEY || 'sk_test_local_dummy_key';
    stripeClientCron = require('stripe')(key);
  }
  return stripeClientCron;
}

// Helper: write a CronLog document (best-effort)
const logCronJob = async (jobName, success, details = '', error = null) => {
  try {
    await CronLog.create({ jobName, runAt: new Date(), success, details, error: error ? String(error.message || error) : null });
  } catch (logError) {
    // Avoid crashing cron due to logging failures
    console.error(`Failed to persist cron log ${jobName}:`, logError);
  }
};

const isTestEnv = process.env.NODE_ENV === 'test';

if (isTestEnv) {
  module.exports = {
    startORAutoReleaseCron: () => {},
    cleaningToAvailableCron: () => {},
    paymentReconciliationCron: () => {},
    aiEmbeddingReindexCron: () => {},
  };
} else {

  // Operating Room Auto-Release (runs every minute)
  const startORAutoReleaseCron = () => {
    cron.schedule('* * * * *', async () => {
      const jobName = 'or-auto-release';
      try {
        const now = new Date();
        const expiredORs = await OperatingRoom.find({ expectedRelease: { $lt: now }, isAvailable: false, status: 'occupied' });

        let releasedCount = 0;
        for (const or of expiredORs) {
          try {
            or.history.push({
              patient: or.currentPatient,
              doctor: or.assignedDoctor,
              surgeryType: or.notes || 'Unspecified',
              startedAt: or.occupiedSince,
              endedAt: or.expectedRelease,
              notes: 'Auto-released by cron',
            });
            or.isAvailable = true;
            or.status = 'cleaning';
            or.currentPatient = null;
            or.assignedDoctor = null;
            or.occupiedSince = null;
            or.expectedRelease = null;
            await or.save();
            releasedCount++;
          } catch (orError) {
            console.error(`Failed to release OR ${or.roomNumber}:`, orError);
            await logCronJob(jobName, false, `Failed to release OR ${or.roomNumber}`, orError);
          }
        }

        await logCronJob(jobName, true, `Released ${releasedCount} OR(s)`);
      } catch (error) {
        console.error('OR auto-release cron failed:', error);
        await logCronJob(jobName, false, 'Job failed', error);
      }
    });
  };

  // Cleaning -> Available (every 5 minutes)
  const cleaningToAvailableCron = () => {
    cron.schedule('*/5 * * * *', async () => {
      const jobName = 'or-cleaning-to-available';
      try {
        const thirtyMinsAgo = new Date(Date.now() - 30 * 60 * 1000);
        const cleaningORs = await OperatingRoom.find({ status: 'cleaning', lastCleanedAt: { $lt: thirtyMinsAgo } });

        let freedCount = 0;
        for (const or of cleaningORs) {
          try {
            or.status = 'available';
            or.isAvailable = true;
            or.lastCleanedAt = new Date();
            await or.save();
            freedCount++;
          } catch (orError) {
            console.error(`Failed to update OR ${or.roomNumber}:`, orError);
            await logCronJob(jobName, false, `Failed to update OR ${or.roomNumber}`, orError);
          }
        }

        await logCronJob(jobName, true, `Freed ${freedCount} OR(s)`);
      } catch (error) {
        console.error('OR cleaning cron failed:', error);
        await logCronJob(jobName, false, 'Job failed', error);
      }
    });
  };

  // Payment reconciliation (daily at 02:00)
  const paymentReconciliationCron = () => {
    cron.schedule('0 2 * * *', async () => {
      const jobName = 'payment-reconciliation';
      try {
        const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const pendingPayments = await Payment.find({ status: 'processing', createdAt: { $lt: twentyFourHoursAgo } });

        let processedCount = 0;
        let failedCount = 0;
        for (const payment of pendingPayments) {
          try {
            const stripe = getStripe();
            const paymentIntent = await stripe.paymentIntents.retrieve(payment.transactionId);

            if (paymentIntent.status === 'succeeded') {
              payment.status = 'completed';
              await payment.save();
              if (payment.billing) {
                const billing = await Billing.findById(payment.billing);
                if (billing) await billing.updateBalance();
              }
              processedCount++;
            } else if (['canceled', 'failed'].includes(paymentIntent.status)) {
              payment.status = 'failed';
              await payment.save();
              processedCount++;
            }
          } catch (paymentError) {
            console.error(`Failed to reconcile payment ${payment._id}:`, paymentError);
            failedCount++;
          }
        }

        await logCronJob(jobName, true, `Reconciled ${processedCount} payments (${failedCount} failed)`);
      } catch (error) {
        console.error('Payment reconciliation cron failed:', error);
        await logCronJob(jobName, false, 'Job failed', error);
      }
    });
  };

  // AI embedding reindex (nightly)
  const aiEmbeddingReindexCron = () => {
    cron.schedule('30 3 * * *', async () => {
      const jobName = 'ai-embedding-reindex';
      try {
        await reindexChatSessions(100);
        await reindexComponentDocs(100);
        await logCronJob(jobName, true, 'AI embeddings successfully refreshed.');
      } catch (error) {
        console.error('AI embedding reindex failed:', error);
        await logCronJob(jobName, false, 'AI reindexing failed', error);
      }
    });
  };

  module.exports = { startORAutoReleaseCron, cleaningToAvailableCron, paymentReconciliationCron, aiEmbeddingReindexCron };
}
