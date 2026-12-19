const express = require('express');
const router = express.Router();

const orderModel = require('../db/models/orderModel');
const { requireAuth } = require('../middleware/auth');
const { apiLimiter } = require('../middleware/rateLimiters');

router.use(requireAuth);

router.get('/', apiLimiter, async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 100);
    const offset = parseInt(req.query.offset, 10) || 0;
    const orders = await orderModel.findByUser(req.user.id, { limit, offset });
    res.json({ orders });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', apiLimiter, async (req, res, next) => {
  try {
    const order = await orderModel.findById(req.params.id);
    if (!order || order.user_id !== req.user.id) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    res.json({ order });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
