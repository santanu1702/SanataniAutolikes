require('dotenv').config();
const express = require('express');
const path = require('path');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const pgSession = require('connect-pg-simple')(session);

const config = require('./config/config');
const pool = require('./db/pool');
const { attachUser, requireAuth } = require('./middleware/auth');
const { apiLimiter } = require('./middleware/rateLimiters');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const orderRoutes = require('./routes/orderRoutes');
const freeTrialRoutes = require('./routes/freeTrialRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const miscRoutes = require('./routes/miscRoutes');

const app = express();
app.set('trust proxy', 1); // Required on Render for secure cookies + correct req.ip

/* ================= Security headers ================= */
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://checkout.razorpay.com', 'https://unpkg.com', "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'", 'https://lumberjack.razorpay.com', 'https://api.razorpay.com'],
        frameSrc: ["'self'", 'https://api.razorpay.com', 'https://checkout.razorpay.com'],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

app.use(cors({ origin: config.appUrl, credentials: true }));

/* ============ Razorpay webhook needs the RAW body BEFORE json parsing ============ */
app.use('/api/payments/webhook', express.raw({ type: 'application/json' }));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());

/* ================= Sessions (PostgreSQL-backed) ================= */
app.use(
  session({
    store: new pgSession({ pool, tableName: 'session', createTableIfMissing: true }),
    name: 'sanatani.sid',
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: config.env === 'production',
      sameSite: 'lax',
      maxAge: 2 * 60 * 60 * 1000, // 2 hours default; extended on "remember me"
    },
  })
);

app.use(attachUser);

/* ================= Public health check (no auth, no rate limit) ================= */
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'up',
    service: 'uid-likes-portal',
    timestamp: new Date().toISOString(),
  });
});

/* ================= API routes ================= */
app.use('/api/auth', authRoutes);
app.use('/api/user', apiLimiter, userRoutes);
app.use('/api/orders', apiLimiter, orderRoutes);
app.use('/api/free-trial', freeTrialRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api', miscRoutes);

/* ================= Expose minimal session info for frontend nav rendering ================= */
app.get('/api/session', (req, res) => {
  if (req.user) {
    return res.json({
      authenticated: true,
      user: { id: req.user.id, fullName: req.user.full_name, email: req.user.email },
    });
  }
  res.json({ authenticated: false });
});

/* ================= Static frontend ================= */
app.use(
  express.static(path.join(__dirname, 'public'), {
    extensions: ['html'],
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  })
);

/* Protect dashboard-family pages at the document level too (defense in depth) */
const protectedPages = ['/dashboard.html', '/orders.html', '/profile.html', '/free-trial.html'];
protectedPages.forEach((page) => {
  app.get(page, requireAuth, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', page));
  });
});

/* ================= 404 ================= */
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Not found.' });
  }
  res.status(404).sendFile(path.join(__dirname, 'public', '404.html'), (err) => {
    if (err) res.status(404).send('Page not found.');
  });
});

/* ================= Error handler ================= */
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[server] Unhandled error:', err);
  if (req.path.startsWith('/api/')) {
    return res.status(500).json({ error: 'An unexpected error occurred. Please try again.' });
  }
  res.status(500).send('An unexpected error occurred.');
});

app.listen(config.port, () => {
  console.log(`[server] ${config.brand.name} running on port ${config.port} (${config.env})`);
  if (!pool) console.warn('[server] Database pool not initialized.');
});

module.exports = app;
