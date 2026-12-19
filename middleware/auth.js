/**
 * Session-based auth guards.
 * req.session.userId is set on successful login (local or Google).
 */
const userModel = require('../db/models/userModel');

async function attachUser(req, res, next) {
  if (req.session && req.session.userId) {
    try {
      const user = await userModel.findById(req.session.userId);
      if (user && user.is_active) {
        req.user = user;
      } else {
        req.session.destroy(() => {});
      }
    } catch (err) {
      return next(err);
    }
  }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) {
    if (req.accepts('html') && !req.path.startsWith('/api/')) {
      return res.redirect('/login.html?redirect=' + encodeURIComponent(req.originalUrl));
    }
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  next();
}

function requireGuest(req, res, next) {
  if (req.user) {
    if (req.accepts('html') && !req.path.startsWith('/api/')) {
      return res.redirect('/dashboard.html');
    }
    return res.status(400).json({ error: 'Already authenticated.' });
  }
  next();
}

module.exports = { attachUser, requireAuth, requireGuest };
