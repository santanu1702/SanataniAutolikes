const pool = require('../pool');
const config = require('../../config/config');

async function countClaimsForUser(userId) {
  const { rows } = await pool.query(
    'SELECT COUNT(*)::int AS count FROM free_trial_claims WHERE user_id = $1',
    [userId]
  );
  return rows[0].count;
}

async function recentClaimForUid(uid) {
  const { rows } = await pool.query(
    `SELECT * FROM free_trial_claims
     WHERE uid = $1 AND created_at > NOW() - ($2 || ' hours')::interval
     ORDER BY created_at DESC LIMIT 1`,
    [uid, config.freeTrial.cooldownHours]
  );
  return rows[0] || null;
}

async function recentClaimForIp(ip) {
  const { rows } = await pool.query(
    `SELECT * FROM free_trial_claims
     WHERE ip_address = $1 AND created_at > NOW() - ($2 || ' hours')::interval
     ORDER BY created_at DESC LIMIT 1`,
    [ip, config.freeTrial.cooldownHours]
  );
  return rows[0] || null;
}

async function recordClaim({ userId, uid, platform, ipAddress, orderId }) {
  const { rows } = await pool.query(
    `INSERT INTO free_trial_claims (user_id, uid, platform, ip_address, order_id)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [userId, uid, platform, ipAddress, orderId]
  );
  return rows[0];
}

async function isEligible(userId) {
  const count = await countClaimsForUser(userId);
  return count < config.freeTrial.maxPerAccount;
}

module.exports = {
  countClaimsForUser,
  recentClaimForUid,
  recentClaimForIp,
  recordClaim,
  isEligible,
};
