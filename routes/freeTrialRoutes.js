const express = require('express');
const router = express.Router();

const orderModel = require('../db/models/orderModel');
const freeTrialModel = require('../db/models/freeTrialModel');
const telegramService = require('../services/telegramService');
const config = require('../config/config');
const { requireAuth } = require('../middleware/auth');
const { freeTrialLimiter } = require('../middleware/rateLimiters');
const { uidRules, platformRules, handleValidation } = require('../middleware/validators');

router.post(
  '/claim',
  requireAuth,
  freeTrialLimiter,
  uidRules(),
  platformRules(),
  handleValidation,
  async (req, res, next) => {
    try {
      const { uid, platform } = req.body;
      const ip = req.ip;

      const eligible = await freeTrialModel.isEligible(req.user.id);
      if (!eligible) {
        return res.status(403).json({
          error: `Free trial already used. Each account is eligible for ${config.freeTrial.maxPerAccount} free trial.`,
        });
      }

      const recentForUid = await freeTrialModel.recentClaimForUid(uid);
      if (recentForUid) {
        return res.status(429).json({
          error: `This UID recently claimed a free trial. Please try again after the cooldown period.`,
        });
      }

      const recentForIp = await freeTrialModel.recentClaimForIp(ip);
      if (recentForIp) {
        return res.status(429).json({
          error: 'Too many free trial attempts from this network. Please try again later.',
        });
      }

      // Free trial order: 10 likes, amount 0, auto-marked paid (no payment step).
      const order = await orderModel.createOrder({
        userId: req.user.id,
        planId: 'starter', // tracked under starter tier for reporting; amount is overridden to 0 below
        uid,
        platform,
        amount: 0,
        isFreeTrial: true,
      });

      await freeTrialModel.recordClaim({
        userId: req.user.id,
        uid,
        platform,
        ipAddress: ip,
        orderId: order.id,
      });

      telegramService.notifyAdminOfOrder(order, req.user).catch((err) => {
        console.error('[free-trial] Telegram notify failed:', err.message);
      });

      const deepLink = telegramService.buildDeepLink(`free_${uid}`);

      res.status(201).json({
        message: 'Free trial activated. Continue to our Telegram bot to complete verification.',
        order: { id: order.id, orderNumber: order.order_number },
        telegramDeepLink: deepLink,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/eligibility', requireAuth, async (req, res, next) => {
  try {
    const eligible = await freeTrialModel.isEligible(req.user.id);
    res.json({ eligible });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
