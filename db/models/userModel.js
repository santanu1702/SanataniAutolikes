const pool = require('../pool');

const PUBLIC_FIELDS = `
  id, full_name, email, google_id, telegram_username, telegram_chat_id,
  email_verified, is_active, created_at
`;

async function findByEmail(email) {
  const { rows } = await pool.query(
    'SELECT * FROM users WHERE email = $1 LIMIT 1',
    [email.toLowerCase().trim()]
  );
  return rows[0] || null;
}

async function findById(id) {
  const { rows } = await pool.query(
    `SELECT ${PUBLIC_FIELDS} FROM users WHERE id = $1 LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function findByIdWithSecrets(id) {
  const { rows } = await pool.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [id]);
  return rows[0] || null;
}

async function findByGoogleId(googleId) {
  const { rows } = await pool.query('SELECT * FROM users WHERE google_id = $1 LIMIT 1', [googleId]);
  return rows[0] || null;
}

async function createUser({ fullName, email, passwordHash, googleId, emailVerified, verifyToken, verifyExpires }) {
  const { rows } = await pool.query(
    `INSERT INTO users (full_name, email, password_hash, google_id, email_verified, email_verify_token, email_verify_expires)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING ${PUBLIC_FIELDS}`,
    [fullName, email.toLowerCase().trim(), passwordHash || null, googleId || null, emailVerified || false, verifyToken || null, verifyExpires || null]
  );
  return rows[0];
}

async function setEmailVerified(userId) {
  await pool.query(
    `UPDATE users SET email_verified = TRUE, email_verify_token = NULL, email_verify_expires = NULL, updated_at = NOW()
     WHERE id = $1`,
    [userId]
  );
}

async function findByVerifyToken(token) {
  const { rows } = await pool.query(
    'SELECT * FROM users WHERE email_verify_token = $1 AND email_verify_expires > NOW() LIMIT 1',
    [token]
  );
  return rows[0] || null;
}

async function setResetToken(userId, token, expires) {
  await pool.query(
    'UPDATE users SET reset_token = $2, reset_token_expires = $3, updated_at = NOW() WHERE id = $1',
    [userId, token, expires]
  );
}

async function findByResetToken(token) {
  const { rows } = await pool.query(
    'SELECT * FROM users WHERE reset_token = $1 AND reset_token_expires > NOW() LIMIT 1',
    [token]
  );
  return rows[0] || null;
}

async function updatePassword(userId, passwordHash) {
  await pool.query(
    `UPDATE users SET password_hash = $2, reset_token = NULL, reset_token_expires = NULL, updated_at = NOW()
     WHERE id = $1`,
    [userId, passwordHash]
  );
}

async function updateProfile(userId, { fullName, telegramUsername }) {
  const { rows } = await pool.query(
    `UPDATE users SET
       full_name = COALESCE($2, full_name),
       telegram_username = COALESCE($3, telegram_username),
       updated_at = NOW()
     WHERE id = $1
     RETURNING ${PUBLIC_FIELDS}`,
    [userId, fullName || null, telegramUsername || null]
  );
  return rows[0];
}

async function linkGoogleAccount(userId, googleId) {
  await pool.query('UPDATE users SET google_id = $2, updated_at = NOW() WHERE id = $1', [userId, googleId]);
}

async function requestDeletion(userId) {
  await pool.query(
    'UPDATE users SET deletion_requested_at = NOW(), is_active = FALSE, updated_at = NOW() WHERE id = $1',
    [userId]
  );
}

module.exports = {
  findByEmail,
  findById,
  findByIdWithSecrets,
  findByGoogleId,
  createUser,
  setEmailVerified,
  findByVerifyToken,
  setResetToken,
  findByResetToken,
  updatePassword,
  updateProfile,
  linkGoogleAccount,
  requestDeletion,
};
