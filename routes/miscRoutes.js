const express = require('express');
const router = express.Router();

const pool = require('../db/pool');
const config = require('../config/config');
const razorpayService = require('../services/razorpayService');
const telegramService = require('../services/telegramService');
const googleAuthService = require('../services/googleAuthService');
const { contactRules, handleValidation } = require('../middleware/validators');
const { contactLimiter } = require('../middleware/rateLimiters');

/* ---------------- Public brand/plan config for frontend ---------------- */
router.get('/config', (req, res) => {
  res.json({
    brand: config.brand,
    plans: config.plans,
    telegramBotUrl: config.telegram.botUrl,
    googleEnabled: googleAuthService.isEnabled(),
    razorpayEnabled: razorpayService.isEnabled(),
  });
});

/* ---------------- Contact form ---------------- */
router.post('/contact', contactLimiter, contactRules(), handleValidation, async (req, res, next) => {
  try {
    const { name, email, subject, message } = req.body;
    await pool.query(
      'INSERT INTO contact_messages (name, email, subject, message) VALUES ($1, $2, $3, $4)',
      [name, email, subject || null, message]
    );
    res.status(201).json({ message: 'Thank you for reaching out. Our support team will respond shortly.' });
  } catch (err) {
    next(err);
  }
});

/* ---------------- Health check (for UptimeRobot) ---------------- */
router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'up',
    service: 'uid-likes-portal',
    timestamp: new Date().toISOString(),
  });
});

/* ---------------- Status page data ---------------- */
router.get('/status', async (req, res) => {
  let dbStatus = 'down';
  try {
    await pool.query('SELECT 1');
    dbStatus = 'up';
  } catch (e) {
    dbStatus = 'down';
  }

  res.json({
    website: 'operational',
    api: 'operational',
    database: dbStatus,
    telegramConfigured: config.telegram.enabled,
    razorpayConfigured: razorpayService.isEnabled(),
    googleOAuthConfigured: googleAuthService.isEnabled(),
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
