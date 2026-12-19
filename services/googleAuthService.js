const { OAuth2Client } = require('google-auth-library');
const config = require('../config/config');

let client = null;
if (config.google.enabled) {
  client = new OAuth2Client(config.google.clientId, config.google.clientSecret, config.google.callbackUrl);
}

function isEnabled() {
  return Boolean(client);
}

function getAuthUrl(state) {
  if (!client) throw new Error('Google OAuth is not configured on this server.');
  return client.generateAuthUrl({
    access_type: 'online',
    scope: ['openid', 'email', 'profile'],
    prompt: 'select_account',
    state,
  });
}

/**
 * Exchanges the authorization code for tokens and returns the verified
 * ID token payload (sub, email, name, etc). The client secret never
 * leaves this server-side module.
 */
async function handleCallback(code) {
  if (!client) throw new Error('Google OAuth is not configured on this server.');
  const { tokens } = await client.getToken(code);
  const ticket = await client.verifyIdToken({
    idToken: tokens.id_token,
    audience: config.google.clientId,
  });
  const payload = ticket.getPayload();
  return {
    googleId: payload.sub,
    email: payload.email,
    emailVerified: payload.email_verified,
    name: payload.name || payload.email.split('@')[0],
  };
}

module.exports = { isEnabled, getAuthUrl, handleCallback };
