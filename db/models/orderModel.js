const pool = require('../pool');
const { customAlphabet } = require('nanoid');

const genOrderNumber = customAlphabet('0123456789ABCDEFGHJKLMNPQRSTUVWXYZ', 10);

function newOrderNumber() {
  return `SAL-${genOrderNumber()}`;
}

async function createOrder({ userId, planId, uid, platform, amount, isFreeTrial }) {
  const orderNumber = newOrderNumber();
  const { rows } = await pool.query(
    `INSERT INTO orders (order_number, user_id, plan_id, uid, platform, amount, is_free_trial, payment_status, service_status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [
      orderNumber,
      userId,
      planId,
      uid,
      platform || 'general',
      amount,
      Boolean(isFreeTrial),
      isFreeTrial ? 'paid' : 'pending_payment', // free trials have no payment step
      'pending',
    ]
  );
  return rows[0];
}

async function attachRazorpayOrder(orderId, razorpayOrderId) {
  const { rows } = await pool.query(
    'UPDATE orders SET razorpay_order_id = $2, updated_at = NOW() WHERE id = $1 RETURNING *',
    [orderId, razorpayOrderId]
  );
  return rows[0];
}

async function findById(orderId) {
  const { rows } = await pool.query('SELECT * FROM orders WHERE id = $1 LIMIT 1', [orderId]);
  return rows[0] || null;
}

async function findByRazorpayOrderId(razorpayOrderId) {
  const { rows } = await pool.query(
    'SELECT * FROM orders WHERE razorpay_order_id = $1 LIMIT 1',
    [razorpayOrderId]
  );
  return rows[0] || null;
}

async function findByOrderNumber(orderNumber) {
  const { rows } = await pool.query('SELECT * FROM orders WHERE order_number = $1 LIMIT 1', [orderNumber]);
  return rows[0] || null;
}

async function findByUser(userId, { limit = 50, offset = 0 } = {}) {
  const { rows } = await pool.query(
    `SELECT o.*, p.name AS plan_name, p.likes AS plan_likes
     FROM orders o
     JOIN plans p ON p.id = o.plan_id
     WHERE o.user_id = $1
     ORDER BY o.created_at DESC
     LIMIT $2 OFFSET $3`,
    [userId, limit, offset]
  );
  return rows;
}

async function markPaid(orderId, { razorpayPaymentId, razorpaySignature, transactionRef }) {
  const { rows } = await pool.query(
    `UPDATE orders SET
       payment_status = 'paid',
       service_status = 'processing',
       razorpay_payment_id = $2,
       razorpay_signature = $3,
       transaction_ref = $4,
       updated_at = NOW()
     WHERE id = $1 AND payment_status != 'paid'
     RETURNING *`,
    [orderId, razorpayPaymentId, razorpaySignature, transactionRef]
  );
  return rows[0] || null; // null means it was already paid (idempotent)
}

async function markFailed(orderId, reason) {
  const { rows } = await pool.query(
    `UPDATE orders SET payment_status = 'failed', service_status = 'failed', notes = $2, updated_at = NOW()
     WHERE id = $1 RETURNING *`,
    [orderId, reason || null]
  );
  return rows[0];
}

async function markRefunded(orderId) {
  const { rows } = await pool.query(
    `UPDATE orders SET payment_status = 'refunded', updated_at = NOW() WHERE id = $1 RETURNING *`,
    [orderId]
  );
  return rows[0];
}

async function setTelegramNotified(orderId) {
  await pool.query('UPDATE orders SET telegram_notified = TRUE, updated_at = NOW() WHERE id = $1', [orderId]);
}

async function updateServiceStatus(orderId, status) {
  const { rows } = await pool.query(
    'UPDATE orders SET service_status = $2, updated_at = NOW() WHERE id = $1 RETURNING *',
    [orderId, status]
  );
  return rows[0];
}

async function getUserStats(userId) {
  const { rows } = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE TRUE) AS total_orders,
       COUNT(*) FILTER (WHERE service_status = 'completed') AS completed_orders,
       COUNT(*) FILTER (WHERE service_status IN ('pending','processing')) AS pending_orders,
       COUNT(*) FILTER (WHERE service_status = 'failed' OR payment_status = 'failed') AS failed_orders
     FROM orders WHERE user_id = $1`,
    [userId]
  );
  return rows[0];
}

module.exports = {
  createOrder,
  attachRazorpayOrder,
  findById,
  findByRazorpayOrderId,
  findByOrderNumber,
  findByUser,
  markPaid,
  markFailed,
  markRefunded,
  setTelegramNotified,
  updateServiceStatus,
  getUserStats,
};
