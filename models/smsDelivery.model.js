const mongoose = require('mongoose');

const smsDeliverySchema = new mongoose.Schema({
  smsId: {
    type: String,
    unique: true,
    required: true
  },
  provider: {
    type: String,
    enum: ['twilio', 'other'],
    default: 'twilio'
  },
  phoneNumber: String,
  body: String,
  status: {
    type: String,
    enum: ['queued', 'sending', 'sent', 'failed', 'delivered', 'undelivered'],
    default: 'queued'
  },
  errorCode: String,
  errorMessage: String,
  sentAt: Date,
  deliveredAt: Date,
  paymentId: {
    type: mongoose.Schema.ObjectId,
    ref: 'Payment'
  },
  notificationId: String, // link to notification that triggered SMS
  rawResponse: mongoose.Schema.Types.Mixed
}, {
  timestamps: true
});

smsDeliverySchema.index({ smsId: 1 }, { unique: true });
smsDeliverySchema.index({ phoneNumber: 1 });
smsDeliverySchema.index({ status: 1 });
smsDeliverySchema.index({ createdAt: -1 });

module.exports = mongoose.model('SMSDelivery', smsDeliverySchema);
