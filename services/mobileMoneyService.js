/**
 * MobileMoney service (M-Pesa/Airtel/MTN etc) - Minimal/mock implementation
 * - initiatePayment(provider, phoneNumber, amount, reference)
 * - validateWebhookSignature(headers, body)
 *
 * Providers vary, so this is a pluggable adapter with simple mocks for tests.
 */

const crypto = require('crypto');
const mpesaService = require('./mpesaService');

class MobileMoneyService {
	constructor() {
		this.providers = ['mpesa', 'airtel', 'mtn', 'orange'];
		this.secret = process.env.MOBILE_MONEY_SECRET || 'mobilemoney_default_secret';
	}

	async initiatePayment(provider, phoneNumber, amount, reference) {
		if (!this.providers.includes(provider)) {
			throw new Error('Unsupported mobile money provider');
		}

		if (provider === 'mpesa') {
			// Use mpesaService to do STK push
			const res = await mpesaService.stkPush(phoneNumber, amount, reference, `Payment for ${reference}`);
			return {
				checkoutRequestId: res.CheckoutRequestID || res.checkoutRequestId || res.CheckoutRequestID || res.CheckoutRequestID,
				merchantRequestId: res.MerchantRequestID || res.merchantRequestId,
				payment_url: res.payment_url || null,
				customerMessage: res.ResponseDescription || res.response || 'Request initiated',
				provider,
				amount,
				phoneNumber,
				reference
			};
		}

		// Fallback mock for other providers
		const checkoutRequestId = `CHK-${provider.toUpperCase()}-${Date.now()}-${Math.random().toString(36).slice(2,6)}`;
		const merchantRequestId = `MR-${provider.toUpperCase()}-${Date.now()}-${Math.random().toString(36).slice(2,6)}`;
		const payment_url = `${process.env.MOBILE_MONEY_PAYMENT_URL || 'https://example.com/mobilemoney/pay'}/${checkoutRequestId}`;
		const customerMessage = `A payment request has been sent to ${phoneNumber} for ${amount}.`;

		return {
			checkoutRequestId,
			merchantRequestId,
			payment_url,
			customerMessage,
			provider,
			amount,
			phoneNumber,
			reference
		};
	}

	// Mock verification helper; delegate to provider-specific validator when available
	validateWebhookSignature(headers, body) {
		try {
			// If mpesa-specific signature secret is configured use that
			if (mpesaService && mpesaService.validateCallbackSignature) {
				const ok = mpesaService.validateCallbackSignature(headers, body);
				if (typeof ok === 'boolean') return ok;
			}

			const signature = headers['x-mobilemoney-signature'] || headers['x-signature'];
			if (!signature) return false;
			const computed = crypto.createHmac('sha256', this.secret).update(JSON.stringify(body)).digest('hex');
			return computed === signature;
		} catch (err) {
			return false;
		}
	}
}

module.exports = new MobileMoneyService();

