const express = require('express');
const bcrypt = require('bcrypt');
const router = express.Router();

const userModel = require('../db/models/userModel');
const orderModel = require('../db/models/orderModel');
const { requireAuth } = require('../middleware/auth');
const { apiLimiter } = require('../middleware/rateLimiters');

const BCRYPT_ROUNDS = 12;

router.use(requireAuth);

/* ---------------- Dashboard overview ---------------- */
router.get('/overview', apiLimiter, async (req, res, next) => {
  try {
    const stats = await orderModel.getUserStats(req.user.id);
    const recentOrders = await orderModel.findByUser(req.user.id, { limit: 5 });
    res.json({
      user: {
        id: req.user.id,
        fullName: req.user.full_name,
        email: req.user.email,
        telegramUsername: req.user.telegram_username,
        createdAt: req.user.created_at,
      },
      stats: {
        totalOrders: Number(stats.total_orders),
        completedOrders: Number(stats.completed_orders),
        pendingOrders: Number(stats.pending_orders),
        failedOrders: Number(stats.failed_orders),
      },
      recentOrders,
    });
  } catch (err) {
    next(err);
  }
});

/* ---------------- Update profile ---------------- */
router.put('/profile', apiLimiter, async (req, res, next) => {
  try {
    const { fullName, telegramUsername } = req.body;
    if (fullName && fullName.trim().length > 150) {
      return res.status(400).json({ error: 'Full name is too long.' });
    }
    const updated = await userModel.updateProfile(req.user.id, {
      fullName: fullName ? fullName.trim() : null,
      telegramUsername: telegramUsername ? telegramUsername.trim().replace(/^@/, '') : null,
    });
    res.json({ message: 'Profile updated successfully.', user: updated });
  } catch (err) {
    next(err);
  }
});

/* ---------------- Change password ---------------- */
router.post('/change-password', apiLimiter, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }
    const fullUser = await userModel.findByIdWithSecrets(req.user.id);
    if (fullUser.password_hash) {
      if (!currentPassword) {
        return res.status(400).json({ error: 'Current password is required.' });
      }
      const match = await bcrypt.compare(currentPassword, fullUser.password_hash);
      if (!match) {
        return res.status(401).json({ error: 'Current password is incorrect.' });
      }
    }
    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await userModel.updatePassword(req.user.id, passwordHash);
    res.json({ message: 'Password changed successfully.' });
  } catch (err) {
    next(err);
  }
});

/* ---------------- Request account deletion ---------------- */
router.post('/request-deletion', apiLimiter, async (req, res, next) => {
  try {
    await userModel.requestDeletion(req.user.id);
    req.session.destroy(() => {});
    res.json({ message: 'Account deletion requested. Your account has been deactivated.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
