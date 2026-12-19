-- ============================================
-- SANATANI AUTOLIKES - PostgreSQL Schema
-- ============================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------- Users ----------
CREATE TABLE IF NOT EXISTS users (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name         VARCHAR(150) NOT NULL,
  email             VARCHAR(255) UNIQUE NOT NULL,
  password_hash     VARCHAR(255),           -- NULL for Google-only accounts
  google_id         VARCHAR(255) UNIQUE,
  telegram_username VARCHAR(100),
  telegram_chat_id  VARCHAR(100),
  email_verified    BOOLEAN NOT NULL DEFAULT FALSE,
  email_verify_token VARCHAR(255),
  email_verify_expires TIMESTAMPTZ,
  reset_token       VARCHAR(255),
  reset_token_expires TIMESTAMPTZ,
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  deletion_requested_at TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);

-- ---------- Sessions (connect-pg-simple) ----------
CREATE TABLE IF NOT EXISTS "session" (
  "sid"    VARCHAR NOT NULL COLLATE "default",
  "sess"   JSON NOT NULL,
  "expire" TIMESTAMP(6) NOT NULL
)
WITH (OIDS=FALSE);

ALTER TABLE "session" DROP CONSTRAINT IF EXISTS "session_pkey";
ALTER TABLE "session" ADD CONSTRAINT "session_pkey" PRIMARY KEY ("sid") NOT DEFERRABLE INITIALLY IMMEDIATE;
CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire");

-- ---------- Plans (seeded, mirrors config/config.js) ----------
CREATE TABLE IF NOT EXISTS plans (
  id        VARCHAR(50) PRIMARY KEY,
  name      VARCHAR(100) NOT NULL,
  likes     INTEGER NOT NULL,
  price     NUMERIC(10,2) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- ---------- Orders ----------
CREATE TABLE IF NOT EXISTS orders (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number       VARCHAR(30) UNIQUE NOT NULL,
  user_id            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id            VARCHAR(50) NOT NULL REFERENCES plans(id),
  uid                VARCHAR(100) NOT NULL,
  platform           VARCHAR(50) NOT NULL DEFAULT 'general',
  amount             NUMERIC(10,2) NOT NULL,
  currency           VARCHAR(10) NOT NULL DEFAULT 'INR',
  is_free_trial      BOOLEAN NOT NULL DEFAULT FALSE,
  payment_status     VARCHAR(30) NOT NULL DEFAULT 'pending_payment',
    -- pending_payment | paid | failed | refunded
  service_status     VARCHAR(30) NOT NULL DEFAULT 'pending',
    -- pending | processing | completed | failed
  razorpay_order_id  VARCHAR(100),
  razorpay_payment_id VARCHAR(100),
  razorpay_signature VARCHAR(255),
  transaction_ref    VARCHAR(100),
  telegram_notified  BOOLEAN NOT NULL DEFAULT FALSE,
  notes              TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_user ON orders (user_id);
CREATE INDEX IF NOT EXISTS idx_orders_razorpay_order ON orders (razorpay_order_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (payment_status, service_status);

-- ---------- Free Trial Claims (abuse prevention) ----------
CREATE TABLE IF NOT EXISTS free_trial_claims (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  uid         VARCHAR(100) NOT NULL,
  platform    VARCHAR(50) NOT NULL DEFAULT 'general',
  ip_address  VARCHAR(64),
  order_id    UUID REFERENCES orders(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_free_trial_user ON free_trial_claims (user_id);
CREATE INDEX IF NOT EXISTS idx_free_trial_uid ON free_trial_claims (uid);

-- ---------- Payment Webhook Events (idempotency log) ----------
CREATE TABLE IF NOT EXISTS webhook_events (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id     VARCHAR(150) UNIQUE NOT NULL,
  event_type   VARCHAR(100) NOT NULL,
  payload      JSONB NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------- Contact Form Submissions ----------
CREATE TABLE IF NOT EXISTS contact_messages (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(150) NOT NULL,
  email       VARCHAR(255) NOT NULL,
  subject     VARCHAR(200),
  message     TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------- Seed Plans ----------
INSERT INTO plans (id, name, likes, price) VALUES
  ('starter', 'STARTER', 50, 49.00),
  ('popular', 'POPULAR', 200, 149.00),
  ('pro', 'PRO', 500, 299.00),
  ('mega', 'MEGA', 1000, 499.00)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  likes = EXCLUDED.likes,
  price = EXCLUDED.price;
