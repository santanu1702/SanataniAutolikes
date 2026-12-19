const express = require('express');
const router = express.Router();

const config = require('../config/config');
const orderModel = require('../db/models/orderModel');
const razorpayService = require('../services/razorpayService');
const telegramService = require('../services/telegramService');
const { requireAuth } = require('../middleware/auth');
const { apiLimiter } = require('../middleware/rateLimiters');
const { uidRules, platformRules, handleValidation } = require('../middleware/validators');

function findPlan(planId) {
  return config.plans.find((p) => p.id === planId);
}

/* ---------------- Public: payment config (safe values only) ---------------- */
router.get('/config', (req, res) => {
  res.json({
    razorpayEnabled: razorpayService.isEnabled(),
    keyId: razorpayService.isEnabled() ? config.razorpay.keyId : null,
    currency: config.brand.currency,
    telegramFallbackUrl: config.telegram.botUrl,
  });
});

/* ---------------- Create order (pending) + Razorpay order ---------------- */
router.post(
  '/create-order',
  requireAuth,
  apiLimiter,
  uidRules(),
  platformRules(),
  handleValidation,
  async (req, res, next) => {
    try {
      const { planId, uid, platform } = req.body;
      const plan = findPlan(planId);
      if (!plan) {
        return res.status(400).json({ error: 'Invalid plan selected.' });
      }

      const order = await orderModel.createOrder({
        userId: req.user.id,
        planId: plan.id,
        uid,
        platform,
        amount: plan.price,
        isFreeTrial: false,
      });

      if (!razorpayService.isEnabled()) {
        // Telegram payment fallback: order stays pending_payment, admin notified to assist manually.
        telegramService.notifyAdminOfOrder(order, req.user).catch(() => {});
        return res.status(201).json({
          order: { id: order.id, orderNumber: order.order_number, amount: order.amount },
          razorpayEnabled: false,
          message: 'Online payment is temporarily unavailable. Please complete payment via our Telegram bot.',
          telegramDeepLink: telegramService.buildDeepLink(`pay_${order.order_number}`),
        });
      }

      const rzpOrder = await razorpayService.createOrder({
        amountInRupees: Number(plan.price),
        receipt: order.order_number,
        notes: { orderId: order.id, userId: req.user.id, uid, planId: plan.id },
      });

      await orderModel.attachRazorpayOrder(order.id, rzpOrder.id);

      res.status(201).json({
        order: { id: order.id, orderNumber: order.order_number, amount: order.amount },
        razorpayEnabled: true,
        razorpayOrderId: rzpOrder.id,
        razorpayKeyId: config.razorpay.keyId,
        amountInPaise: rzpOrder.amount,
        currency: rzpOrder.currency,
        brandName: config.brand.name,
      });
    } catch (err) {
      next(err);
    }
  }
);

/* ---------------- Verify payment (client checkout callback) ---------------- */
router.post('/verify', requireAuth, apiLimiter, async (req, res, next) => {
  try {
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!orderId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Missing payment verification fields.' });
    }

    const order = await orderModel.findById(orderId);
    if (!order || order.user_id !== req.user.id) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    if (order.razorpay_order_id !== razorpay_order_id) {
      return res.status(400).json({ error: 'Order mismatch detected.' });
    }

    const valid = razorpayService.verifyPaymentSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });

    if (!valid) {
      await orderModel.markFailed(order.id, 'Signature verification failed.');
      return res.status(400).json({ error: 'Payment verification failed. If money was deducted, contact support.' });
    }

    const updated = await orderModel.markPaid(order.id, {
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      transactionRef: razorpay_payment_id,
    });

    const finalOrder = updated || (await orderModel.findById(order.id));

    telegramService.notifyAdminOfOrder(finalOrder, req.user).then(() => {
      orderModel.setTelegramNotified(finalOrder.id).catch(() => {});
    }).catch((err) => {
      console.error('[payments] Telegram notify failed:', err.message);
    });

    res.json({
      message: 'Payment verified successfully. Your order is now processing.',
      order: finalOrder,
      telegramDeepLink: telegramService.buildDeepLink(`order_${finalOrder.order_number}`),
    });
  } catch (err) {
    next(err);
  }
});

/* ---------------- Razorpay Webhook (server-to-server, raw body verified) ----------------
 * NOTE: the raw body parser for this exact path is applied globally in server.js
 * BEFORE express.json(), so req.body here arrives as a Buffer, not parsed JSON. */
router.post('/webhook', async (req, res) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const rawBody = req.body; // Buffer, due to the raw body middleware in server.js

    const valid = razorpayService.verifyWebhookSignature({ rawBody: rawBody.toString(), signature });
    if (!valid) {
      return res.status(400).json({ error: 'Invalid webhook signature.' });
    }

    const payload = JSON.parse(rawBody.toString());
    const eventId = req.headers['x-razorpay-event-id'] || `${payload.event}-${Date.now()}`;

    // Idempotency: record the event; ignore duplicates.
    const pool = require('../db/pool');
    const existing = await pool.query('SELECT 1 FROM webhook_events WHERE event_id = $1', [eventId]);
    if (existing.rows.length > 0) {
      return res.json({ status: 'already_processed' });
    }
    await pool.query(
      'INSERT INTO webhook_events (event_id, event_type, payload) VALUES ($1, $2, $3)',
      [eventId, payload.event, payload]
    );

    if (payload.event === 'payment.captured') {
      const rzpOrderId = payload.payload.payment.entity.order_id;
      const paymentId = payload.payload.payment.entity.id;
      const order = await orderModel.findByRazorpayOrderId(rzpOrderId);
      if (order && order.payment_status !== 'paid') {
        await orderModel.markPaid(order.id, {
          razorpayPaymentId: paymentId,
          razorpaySignature: 'webhook_verified',
          transactionRef: paymentId,
        });
      }
    } else if (payload.event === 'payment.failed') {
      const rzpOrderId = payload.payload.payment.entity.order_id;
      const order = await orderModel.findByRazorpayOrderId(rzpOrderId);
      if (order && order.payment_status === 'pending_payment') {
        await orderModel.markFailed(order.id, 'Payment failed per Razorpay webhook.');
      }
    }

    res.json({ status: 'ok' });
  } catch (err) {
    console.error('[webhook] Error processing Razorpay webhook:', err.message);
    res.status(500).json({ error: 'Webhook processing error.' });
  }
});

module.exports = router;
