/**
 * MobilePay adapter (minimal / mock implementation)
 * - createPayment(amount, orderId, description)
 * - createRefund(paymentId, amount)
 * - validateWebhookSignature(headers, body)
 *
 * Real implementation should be provider-specific and use their SDK.
 */

const crypto = require('crypto');

class MobilePayService {
	constructor() {
		this.secret = process.env.MOBILEPAY_SECRET || 'mobilepay_default_secret';
	}

	async createPayment(amount, orderId, description) {
		// In a real provider you'd call the MobilePay API here.
		// Return a minimal payment record with redirectUrl / qrCode for frontend.
		const paymentId = `MPAY-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
		const redirectUrl = `${process.env.MOBILEPAY_BASE_URL || 'https://example.com/mobilepay/checkout'}/${paymentId}`;
		const qrCode = `https://api.qrserver.com/v1/create-qr-code/?data=${encodeURIComponent(redirectUrl)}&size=200x200`;

		return {
			paymentId,
			redirectUrl,
			qrCode,
			amount,
			orderId,
			description
		};
	}

	async createRefund(paymentId, amount) {
		// Stubbed refund response
		const refundId = `MPAY-REFUND-${Date.now()}`;
		return { id: refundId, paymentId, amount };
	}

	// Validate webhook signature (mock)
	validateWebhookSignature(headers, body) {
		try {
			const signature = headers['x-mobilepay-signature'] || headers['x-signature'];
			if (!signature) return false;
			const computed = crypto.createHmac('sha256', this.secret).update(JSON.stringify(body)).digest('hex');
			return computed === signature;
		} catch (err) {
			return false;
		}
	}
}

module.exports = new MobilePayService();
