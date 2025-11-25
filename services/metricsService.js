const prometheus = require('prom-client');

// Create a Registry for metrics
const register = new prometheus.Registry();

// Default metrics (CPU, memory, etc.)
prometheus.collectDefaultMetrics({ register });

// Payment Metrics
const paymentCounter = new prometheus.Counter({
  name: 'hospital_payments_total',
  help: 'Total number of payments processed',
  labelNames: ['method', 'status', 'provider'],
  registers: [register]
});

const paymentAmountHistogram = new prometheus.Histogram({
  name: 'hospital_payment_amount_usd',
  help: 'Payment amount distribution in USD',
  labelNames: ['method'],
  buckets: [10, 50, 100, 500, 1000, 5000, 10000],
  registers: [register]
});

const paymentDurationHistogram = new prometheus.Histogram({
  name: 'hospital_payment_processing_duration_ms',
  help: 'Payment processing time in milliseconds',
  labelNames: ['method', 'status'],
  buckets: [100, 250, 500, 1000, 2000, 5000, 10000],
  registers: [register]
});

// Webhook Metrics
const webhookCounter = new prometheus.Counter({
  name: 'hospital_webhooks_total',
  help: 'Total webhook events received',
  labelNames: ['provider', 'type', 'status'],
  registers: [register]
});

const webhookDurationHistogram = new prometheus.Histogram({
  name: 'hospital_webhook_processing_duration_ms',
  help: 'Webhook processing time in milliseconds',
  labelNames: ['provider'],
  buckets: [50, 100, 200, 500, 1000, 2000],
  registers: [register]
});

const webhookIdempotencyGauge = new prometheus.Gauge({
  name: 'hospital_webhook_idempotency_duplicates_total',
  help: 'Count of duplicate webhook events filtered by idempotency',
  labelNames: ['provider'],
  registers: [register]
});

// SMS Metrics
const smsCounter = new prometheus.Counter({
  name: 'hospital_sms_total',
  help: 'Total SMS messages sent',
  labelNames: ['status'],
  registers: [register]
});

const smsDeliveryGauge = new prometheus.Gauge({
  name: 'hospital_sms_delivery_pending',
  help: 'Number of SMS pending delivery',
  registers: [register]
});

const smsDurationHistogram = new prometheus.Histogram({
  name: 'hospital_sms_duration_ms',
  help: 'SMS delivery time in milliseconds',
  buckets: [100, 500, 1000, 2000, 5000],
  registers: [register]
});

// Queue Metrics
const queueJobCounter = new prometheus.Counter({
  name: 'hospital_queue_jobs_total',
  help: 'Total queue jobs processed',
  labelNames: ['queue', 'status'],
  registers: [register]
});

const queueSizeGauge = new prometheus.Gauge({
  name: 'hospital_queue_size',
  help: 'Current queue size',
  labelNames: ['queue'],
  registers: [register]
});

// Audit Metrics
const auditLogCounter = new prometheus.Counter({
  name: 'hospital_audit_logs_total',
  help: 'Total audit log events',
  labelNames: ['action', 'category'],
  registers: [register]
});

// Export metrics object
module.exports = {
  register,
  paymentCounter,
  paymentAmountHistogram,
  paymentDurationHistogram,
  webhookCounter,
  webhookDurationHistogram,
  webhookIdempotencyGauge,
  smsCounter,
  smsDeliveryGauge,
  smsDurationHistogram,
  queueJobCounter,
  queueSizeGauge,
  auditLogCounter
};
