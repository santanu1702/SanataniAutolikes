/**
 * Central configuration file.
 * Every brand-facing value is sourced from environment variables so the
 * entire site can be re-skinned for another brand without touching code.
 */
require('dotenv').config();

const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 3000,
  appUrl: process.env.APP_URL || 'http://localhost:3000',
  sessionSecret: process.env.SESSION_SECRET || 'dev_insecure_secret_change_me',

  brand: {
    name: process.env.BRAND_NAME || 'SANATANI AUTOLIKES',
    tagline: process.env.BRAND_TAGLINE || 'Premium UID-Based Digital Likes Service',
    supportEmail: process.env.SUPPORT_EMAIL || 'support@example.com',
    supportPhone: process.env.SUPPORT_PHONE || '+91-XXXXXXXXXX',
    address: process.env.BUSINESS_ADDRESS || 'Business address not configured',
    gstin: process.env.GSTIN || '',
    currency: 'INR',
    currencySymbol: '₹',
  },

  db: {
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : false,
  },

  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    callbackUrl: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:3000/api/auth/google/callback',
    get enabled() {
      return Boolean(this.clientId && this.clientSecret);
    },
  },

  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
    get enabled() {
      return Boolean(this.keyId && this.keySecret);
    },
  },

  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN || '',
    adminId: process.env.TELEGRAM_ADMIN_ID || '',
    botUrl: process.env.TELEGRAM_BOT_URL || 'https://t.me/NextGenAutoLikesBOT',
    botUsername: process.env.TELEGRAM_BOT_USERNAME || 'NextGenAutoLikesBOT',
    get enabled() {
      return Boolean(this.botToken);
    },
  },

  smtp: {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT, 10) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'SANATANI AUTOLIKES <no-reply@example.com>',
    get enabled() {
      return Boolean(this.host && this.user && this.pass);
    },
  },

  freeTrial: {
    cooldownHours: parseInt(process.env.FREE_TRIAL_COOLDOWN_HOURS, 10) || 24,
    maxPerAccount: parseInt(process.env.FREE_TRIAL_MAX_PER_ACCOUNT, 10) || 1,
  },

  plans: [
    { id: 'starter', name: 'STARTER', likes: 50, price: 49, popular: false,
      features: ['50 profile likes', 'Standard delivery', 'Order tracking in dashboard', 'Telegram bot support'] },
    { id: 'popular', name: 'POPULAR', likes: 200, price: 149, popular: true,
      features: ['200 profile likes', 'Priority delivery queue', 'Order tracking in dashboard', 'Telegram bot support'] },
    { id: 'pro', name: 'PRO', likes: 500, price: 299, popular: false,
      features: ['500 profile likes', 'Priority delivery queue', 'Order tracking in dashboard', 'Telegram bot support'] },
    { id: 'mega', name: 'MEGA', likes: 1000, price: 499, popular: false,
      features: ['1000 profile likes', 'Highest priority queue', 'Order tracking in dashboard', 'Telegram bot support'] },
  ],
};

module.exports = config;
