/**
 * Server-side only Telegram integration.
 * TELEGRAM_BOT_TOKEN is used exclusively here, on the backend.
 * It must never be sent to any frontend response.
 */
const https = require('https');
const config = require('../config/config');

function apiRequest(method, payload) {
  return new Promise((resolve, reject) => {
    if (!config.telegram.enabled) {
      return resolve({ skipped: true, reason: 'TELEGRAM_BOT_TOKEN not configured' });
    }
    const data = JSON.stringify(payload);
    const options = {
      hostname: 'api.telegram.org',
      path: `/bot${config.telegram.botToken}/${method}`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data),
      },
      timeout: 8000,
    };
    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (e) {
          resolve({ ok: false, raw: body });
        }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('Telegram request timed out')));
    req.write(data);
    req.end();
  });
}

/**
 * Notify the configured admin chat about a verified order.
 * Only called after payment has been verified server-side, or for a
 * genuinely eligible free-trial claim.
 */
async function notifyAdminOfOrder(order, user) {
  if (!config.telegram.enabled) {
    // eslint-disable-next-line no-console
    console.warn(`[telegram] Bot token not configured. Order ${order.order_number} not sent to Telegram.`);
    return { skipped: true };
  }
  if (!config.telegram.adminId) {
    // eslint-disable-next-line no-console
    console.warn('[telegram] TELEGRAM_ADMIN_ID not configured. Skipping admin notification.');
    return { skipped: true };
  }

  const lines = [
    order.is_free_trial ? '🎁 *New Free Trial Order*' : '✅ *New Paid Order*',
    `Order ID: \`${order.order_number}\``,
    `User: ${user.full_name} (${user.email})`,
    `Telegram: ${user.telegram_username ? '@' + user.telegram_username : 'Not linked'}`,
    `UID: \`${order.uid}\``,
    `Platform: ${order.platform}`,
    `Plan: ${order.plan_id}`,
    `Amount: ₹${order.amount}`,
    order.transaction_ref ? `Payment Ref: \`${order.transaction_ref}\`` : 'Payment Ref: N/A (free trial)',
  ];

  return apiRequest('sendMessage', {
    chat_id: config.telegram.adminId,
    text: lines.join('\n'),
    parse_mode: 'Markdown',
  });
}

/** Builds the deep-link URL for a user to open the bot with a start payload. */
function buildDeepLink(startParam) {
  return `${config.telegram.botUrl}?start=${encodeURIComponent(startParam)}`;
}

module.exports = { notifyAdminOfOrder, buildDeepLink };
