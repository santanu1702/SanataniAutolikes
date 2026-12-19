const express = require('express');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const router = express.Router();

const config = require('../config/config');
const userModel = require('../db/models/userModel');
const googleAuthService = require('../services/googleAuthService');
const emailService = require('../services/emailService');
const { authLimiter } = require('../middleware/rateLimiters');
const { registerRules, loginRules, handleValidation } = require('../middleware/validators');
const { requireGuest, requireAuth } = require('../middleware/auth');

const BCRYPT_ROUNDS = 12;

function publicUser(user) {
  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    emailVerified: user.email_verified,
    telegramUsername: user.telegram_username,
    telegramChatId: user.telegram_chat_id,
    createdAt: user.created_at,
    hasGoogle: Boolean(user.google_id),
    hasPassword: Boolean(user.password_hash),
  };
}

/* ---------------- Register ---------------- */
router.post('/register', authLimiter, requireGuest, registerRules(), handleValidation, async (req, res, next) => {
  try {
    const { fullName, email, password } = req.body;

    const existing = await userModel.findByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const verifyToken = crypto.randomBytes(32).toString('hex');
    const verifyExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const user = await userModel.createUser({
      fullName,
      email,
      passwordHash,
      emailVerified: !config.smtp.enabled, // auto-verify if no SMTP configured, to avoid locking users out
      verifyToken: config.smtp.enabled ? verifyToken : null,
      verifyExpires: config.smtp.enabled ? verifyExpires : null,
    });

    if (config.smtp.enabled) {
      emailService.sendVerificationEmail(user, verifyToken).catch((err) => {
        console.error('[auth] Failed to send verification email:', err.message);
      });
    }

    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.userId = user.id;
      res.status(201).json({ message: 'Account created successfully.', user: publicUser(user) });
    });
  } catch (err) {
    next(err);
  }
});

/* ---------------- Login ---------------- */
router.post('/login', authLimiter, requireGuest, loginRules(), handleValidation, async (req, res, next) => {
  try {
    const { email, password, rememberMe } = req.body;
    const user = await userModel.findByEmail(email);

    if (!user || !user.password_hash) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (!user.is_active) {
      return res.status(403).json({ error: 'This account has been deactivated. Contact support for help.' });
    }

    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.userId = user.id;
      if (rememberMe) {
        req.session.cookie.maxAge = 30 * 24 * 60 * 60 * 1000; // 30 days
      }
      res.json({ message: 'Signed in successfully.', user: publicUser(user) });
    });
  } catch (err) {
    next(err);
  }
});

/* ---------------- Logout ---------------- */
router.post('/logout', (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('connect.sid');
    res.json({ message: 'Signed out successfully.' });
  });
});

/* ---------------- Current user ---------------- */
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

/* ---------------- Google OAuth ---------------- */
router.get('/google', (req, res) => {
  if (!googleAuthService.isEnabled()) {
    return res.status(503).send('Google sign-in is not configured on this server yet.');
  }
  const state = crypto.randomBytes(16).toString('hex');
  req.session.oauthState = state;
  res.redirect(googleAuthService.getAuthUrl(state));
});

router.get('/google/callback', async (req, res, next) => {
  try {
    if (!googleAuthService.isEnabled()) {
      return res.status(503).send('Google sign-in is not configured on this server yet.');
    }
    const { code, state } = req.query;
    if (!state || state !== req.session.oauthState) {
      return res.status(400).send('Invalid OAuth state. Please try signing in again.');
    }
    delete req.session.oauthState;

    const profile = await googleAuthService.handleCallback(code);

    let user = await userModel.findByGoogleId(profile.googleId);
    if (!user) {
      const existingByEmail = await userModel.findByEmail(profile.email);
      if (existingByEmail) {
        await userModel.linkGoogleAccount(existingByEmail.id, profile.googleId);
        user = existingByEmail;
      } else {
        user = await userModel.createUser({
          fullName: profile.name,
          email: profile.email,
          googleId: profile.googleId,
          emailVerified: profile.emailVerified,
        });
      }
    }

    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.userId = user.id;
      res.redirect('/dashboard.html');
    });
  } catch (err) {
    console.error('[auth] Google OAuth error:', err.message);
    res.redirect('/login.html?error=google_auth_failed');
  }
});

/* ---------------- Email verification ---------------- */
router.get('/verify-email', async (req, res) => {
  const { token } = req.query;
  if (!token) return res.redirect('/login.html?error=invalid_verify_token');
  const user = await userModel.findByVerifyToken(token);
  if (!user) return res.redirect('/login.html?error=invalid_verify_token');
  await userModel.setEmailVerified(user.id);
  res.redirect('/login.html?verified=1');
});

/* ---------------- Forgot / Reset password ---------------- */
router.post('/forgot-password', authLimiter, async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required.' });

    const user = await userModel.findByEmail(email);
    // Always respond the same way to avoid leaking which emails exist.
    if (user && user.password_hash) {
      const token = crypto.randomBytes(32).toString('hex');
      const expires = new Date(Date.now() + 60 * 60 * 1000);
      await userModel.setResetToken(user.id, token, expires);
      emailService.sendPasswordResetEmail(user, token).catch((err) => {
        console.error('[auth] Failed to send reset email:', err.message);
      });
    }
    res.json({ message: 'If an account exists for that email, a reset link has been sent.' });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', authLimiter, async (req, res, next) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) {
      return res.status(400).json({ error: 'Token and new password are required.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }
    const user = await userModel.findByResetToken(token);
    if (!user) {
      return res.status(400).json({ error: 'This reset link is invalid or has expired.' });
    }
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await userModel.updatePassword(user.id, passwordHash);
    res.json({ message: 'Password reset successfully. You can now sign in.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
