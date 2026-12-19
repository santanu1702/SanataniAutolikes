const crypto = require('crypto');
const config = require('../config/config');

let razorpayInstance = null;
if (config.razorpay.enabled) {
  const Razorpay = require('razorpay');
  razorpayInstance = new Razorpay({
    key_id: config.razorpay.keyId,
    key_secret: config.razorpay.keySecret,
  });
}

function isEnabled() {
  return Boolean(razorpayInstance);
}

/**
 * Creates a Razorpay order server-side. Amount must be in paise.
 */
async function createOrder({ amountInRupees, receipt, notes }) {
  if (!razorpayInstance) {
    throw new Error('Razorpay is not configured on this server.');
  }
  const order = await razorpayInstance.orders.create({
    amount: Math.round(amountInRupees * 100),
    currency: 'INR',
    receipt,
    notes,
  });
  return order;
}

/**
 * Verifies the Razorpay checkout signature server-side.
 * signature = HMAC_SHA256(order_id + "|" + payment_id, key_secret)
 */
function verifyPaymentSignature({ orderId, paymentId, signature }) {
  if (!config.razorpay.keySecret) return false;
  const expected = crypto
    .createHmac('sha256', config.razorpay.keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature || ''));
  } catch (e) {
    return false;
  }
}

/**
 * Verifies an incoming webhook signature against the raw request body.
 */
function verifyWebhookSignature({ rawBody, signature }) {
  if (!config.razorpay.webhookSecret) return false;
  const expected = crypto
    .createHmac('sha256', config.razorpay.webhookSecret)
    .update(rawBody)
    .digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature || ''));
  } catch (e) {
    return false;
  }
}

module.exports = { isEnabled, createOrder, verifyPaymentSignature, verifyWebhookSignature };
