const express = require('express');
const router = express.Router();
const { handleSmsDeliveryWebhook } = require('../controllers/payment.controller');

// Expose the Twilio SMS delivery webhook at /api/v1/notifications/sms/webhook
router.post('/sms/webhook', handleSmsDeliveryWebhook);

module.exports = router;
