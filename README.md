# SANATANI AUTOLIKES

Premium UID-based profile likes service portal — a Node.js/Express backend with a
server-rendered-feel static frontend (HTML + Tailwind CDN + vanilla JS), PostgreSQL
database, Razorpay payments, Google OAuth, and Telegram bot integration.

The entire brand (name, tagline, support email/phone, address) is configurable from
environment variables — see `config/config.js` and `.env.example`.

---

## 1. Tech Stack

- **Frontend:** HTML5, Tailwind CSS (CDN), vanilla JavaScript, Lucide icons
- **Backend:** Node.js, Express.js, REST API
- **Database:** PostgreSQL
- **Auth:** Email/password (bcrypt) + Google OAuth 2.0, PostgreSQL-backed sessions
- **Payments:** Razorpay Checkout + server-side order creation + webhook verification
- **Deployment:** Render + UptimeRobot

---

## 2. Local Installation

### Prerequisites
- Node.js 18+
- PostgreSQL 14+ (local install or a hosted instance)
- A Razorpay account (test mode is fine to start)
- A Google Cloud project (for OAuth) — optional but recommended
- A Telegram bot token (optional, for live order notifications)

### Steps

```bash
# 1. Install dependencies
npm install

# 2. Copy environment template and fill in real values
cp .env.example .env

# 3. Create your PostgreSQL database (example using createdb)
createdb sanatani_autolikes

# 4. Set DATABASE_URL in .env to point at it, e.g.
#    DATABASE_URL=postgres://postgres:yourpassword@localhost:5432/sanatani_autolikes

# 5. Run the migration to create tables and seed plans
npm run migrate

# 6. Start the server
npm run dev     # with nodemon, for local development
# or
npm start       # plain node, as used in production
```

The app will be available at `http://localhost:3000`.

---

## 3. Environment Variables

All variables are documented in `.env.example`. Key groups:

| Group | Variables |
|---|---|
| App | `NODE_ENV`, `PORT`, `APP_URL`, `SESSION_SECRET` |
| Brand | `BRAND_NAME`, `BRAND_TAGLINE`, `SUPPORT_EMAIL`, `SUPPORT_PHONE`, `BUSINESS_ADDRESS`, `GSTIN` |
| Database | `DATABASE_URL`, `PGSSL` |
| Google OAuth | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` |
| Razorpay | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` |
| Telegram | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ADMIN_ID`, `TELEGRAM_BOT_URL`, `TELEGRAM_BOT_USERNAME` |
| Email (SMTP) | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` |
| Free trial | `FREE_TRIAL_COOLDOWN_HOURS`, `FREE_TRIAL_MAX_PER_ACCOUNT` |

**Important:** `SESSION_SECRET`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`,
`GOOGLE_CLIENT_SECRET`, `TELEGRAM_BOT_TOKEN` and `DATABASE_URL` must never be exposed
to the frontend or committed to version control. They are only ever read in
server-side files (`config/`, `services/`, `routes/`).

If `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` are not set, the pricing page
automatically falls back to a Telegram-based payment flow (an admin is notified and
the order stays `pending_payment` until manually confirmed) rather than breaking.

If `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` are not set, the "Sign in with
Google" buttons will show a friendly "not configured yet" message instead of
erroring.

If SMTP is not configured, new accounts are auto-verified (so users are never
locked out), and password reset emails are skipped with a console warning instead
of crashing the request.

---

## 4. PostgreSQL Setup

1. Create a database (locally or with a managed provider such as Render's own
   PostgreSQL, Supabase, or Neon).
2. Set `DATABASE_URL` in your `.env` (or Render environment) to the full
   connection string, e.g.:
   ```
   DATABASE_URL=postgres://user:password@host:5432/dbname
   ```
3. If your provider requires SSL (most managed providers do), set `PGSSL=true`.
4. Run `npm run migrate` to create all tables (`users`, `orders`, `plans`,
   `free_trial_claims`, `webhook_events`, `contact_messages`, `session`) and seed
   the four pricing plans. The migration is idempotent — safe to re-run.

---

## 5. Google OAuth Setup

1. Go to the [Google Cloud Console](https://console.cloud.google.com/) and create
   a new project (or use an existing one).
2. Navigate to **APIs & Services → Credentials → Create Credentials → OAuth
   client ID**.
3. Choose **Web application**.
4. Add an **Authorized redirect URI**:
   - Local: `http://localhost:3000/api/auth/google/callback`
   - Production: `https://YOUR-RENDER-URL/api/auth/google/callback`
5. Copy the generated **Client ID** and **Client Secret** into
   `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
6. Set `GOOGLE_CALLBACK_URL` to match the redirect URI you registered.

The client secret is used only inside `services/googleAuthService.js` on the
server — it is never sent to the browser.

---

## 6. Razorpay Integration Setup

1. Create a [Razorpay](https://razorpay.com/) account and complete KYC (test mode
   works without KYC for development).
2. From **Settings → API Keys**, generate a Key ID and Key Secret. Set these as
   `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
3. From **Settings → Webhooks**, add a webhook pointing to:
   ```
   https://YOUR-RENDER-URL/api/payments/webhook
   ```
   Subscribe to at least `payment.captured` and `payment.failed`. Copy the
   webhook secret into `RAZORPAY_WEBHOOK_SECRET`.
4. The frontend only ever receives the public **Key ID** (via
   `/api/payments/create-order`) — the secret key stays server-side and is used
   exclusively to create orders and verify signatures in
   `services/razorpayService.js`.
5. Every successful checkout is verified twice: once synchronously via the
   `/api/payments/verify` endpoint (signature check), and again asynchronously
   via the webhook, which is idempotent (duplicate events are ignored using the
   `webhook_events` table).

---

## 7. Telegram Bot Integration

1. The bot itself (`@NextGenAutoLikesBOT`) already exists at
   `https://t.me/NextGenAutoLikesBOT` — this project does not create the bot, it
   only notifies it/your admin chat about orders.
2. Get a bot token from [@BotFather](https://t.me/BotFather) if you want the
   backend to send messages as that bot, and set `TELEGRAM_BOT_TOKEN`.
3. Get your own numeric Telegram chat ID (e.g. via `@userinfobot`) and set it as
   `TELEGRAM_ADMIN_ID` — this is where order notifications are sent.
4. `TELEGRAM_BOT_URL` and `TELEGRAM_BOT_USERNAME` control the deep links used
   throughout the site (e.g. `Get Free Likes`, post-payment redirects).
5. The bot token is only ever used server-side in
   `services/telegramService.js` and is never exposed to any frontend response.

If `TELEGRAM_BOT_TOKEN` or `TELEGRAM_ADMIN_ID` are not set, notifications are
skipped with a console warning — orders and free trials still work normally.

---

## 8. Running Locally — Quick Checklist

- [ ] `.env` created and filled in
- [ ] PostgreSQL running and `DATABASE_URL` correct
- [ ] `npm run migrate` completed without errors
- [ ] `npm run dev` starts without errors
- [ ] `http://localhost:3000/health` returns `{"status":"up", ...}`
- [ ] Can register a new account at `/register.html`
- [ ] Can see plans at `/pricing.html`

---

## 9. Deploying to Render

1. Push this repository to GitHub/GitLab.
2. In Render, choose **New → Blueprint** and point it at this repo — it will
   read `render.yaml` automatically. Alternatively, create a **New → Web
   Service** manually with:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/health`
3. Add a managed PostgreSQL instance (Render → New → PostgreSQL), or use an
   external provider, and set `DATABASE_URL` accordingly (with `PGSSL=true`).
4. Fill in every environment variable listed in section 3 via the Render
   dashboard (`Environment` tab). Secrets marked `sync: false` in `render.yaml`
   must be entered manually — they are intentionally not stored in the
   blueprint file.
5. After the first deploy, SSH into the Render shell (or run a one-off job) and
   execute:
   ```bash
   npm run migrate
   ```
6. Update your Google OAuth redirect URI and Razorpay webhook URL to point at
   your live Render URL (see sections 5 and 6).
7. The app listens on `process.env.PORT || 3000`, which Render sets
   automatically.

---

## 10. UptimeRobot Configuration

1. Create a free [UptimeRobot](https://uptimerobot.com/) account.
2. Add a new monitor:
   - **Monitor Type:** HTTP(s)
   - **URL:** `https://YOUR-RENDER-URL/health`
   - **Monitoring Interval:** 5 minutes (or your preferred interval)
3. UptimeRobot will expect an HTTP 200 response with a JSON body like:
   ```json
   { "status": "up", "service": "uid-likes-portal", "timestamp": "..." }
   ```
4. `/health` is intentionally public and **not** rate-limited, so monitoring
   checks are never blocked.
5. Optionally, add the UptimeRobot public status badge URL to `/status.html` by
   editing that file directly — a placeholder section is already included.

---

## 11. Project Structure

```
sanatani-autolikes/
├── config/
│   └── config.js              # Central brand + environment configuration
├── db/
│   ├── pool.js                 # PostgreSQL connection pool
│   ├── schema.sql               # Full schema + seed data
│   ├── migrate.js               # Migration runner (npm run migrate)
│   └── models/                  # Query layer: userModel, orderModel, freeTrialModel
├── middleware/
│   ├── auth.js                  # Session auth guards
│   ├── rateLimiters.js           # express-rate-limit configs
│   └── validators.js             # express-validator rule sets
├── services/
│   ├── emailService.js           # Nodemailer (verification + reset emails)
│   ├── telegramService.js         # Server-side Telegram Bot API calls
│   ├── razorpayService.js         # Order creation + signature/webhook verification
│   └── googleAuthService.js       # Google OAuth 2.0 (google-auth-library)
├── routes/
│   ├── authRoutes.js              # Register, login, logout, Google OAuth, verify, reset
│   ├── userRoutes.js              # Dashboard overview, profile, password, deletion
│   ├── orderRoutes.js             # List / view orders (own orders only)
│   ├── freeTrialRoutes.js          # Free trial claim + eligibility
│   ├── paymentRoutes.js            # Create order, verify payment, Razorpay webhook
│   └── miscRoutes.js               # Public config, contact form, health, status
├── public/                        # Static frontend (HTML, CSS, JS)
│   ├── index.html, login.html, register.html, dashboard.html, pricing.html, ...
│   ├── css/style.css
│   └── js/app.js, footer.js
├── server.js                      # Express app entry point
├── render.yaml                    # Render deployment blueprint
├── package.json
├── .env.example
└── README.md
```

---

## 12. Security Notes

- Passwords are hashed with bcrypt (12 rounds); never stored or logged in plain
  text.
- Sessions are stored in PostgreSQL (`connect-pg-simple`), with `httpOnly`,
  `sameSite=lax` cookies, and `secure` cookies in production.
- Helmet sets standard security headers and a content-security policy scoped to
  Razorpay's checkout script/frame and Google Fonts.
- All authentication endpoints are rate-limited (`middleware/rateLimiters.js`).
- Razorpay payments are verified server-side via HMAC signature comparison
  (`crypto.timingSafeEqual`) — the frontend's confirmation is never trusted on
  its own.
- The Razorpay webhook is similarly signature-verified and idempotent via the
  `webhook_events` table.
- No sensitive secret (Razorpay secret key, Telegram bot token, Google client
  secret, database credentials) is ever sent in an HTTP response body or
  rendered into any HTML/JS served to the browser.
- Every order and profile API route checks that the authenticated session's
  user ID matches the resource being accessed.

---

## 13. What's Real vs. What's a Placeholder

This is a fully wired application, not a mockup:

- Registration, login, logout, Google OAuth, email verification and password
  reset all work against a real PostgreSQL database.
- Orders are created, tracked and updated in PostgreSQL; dashboard statistics
  are computed live from real rows, not hardcoded numbers.
- Razorpay order creation, checkout, signature verification and webhook
  handling are fully implemented — you only need to supply real API keys.
- Telegram order notifications are implemented using the raw Bot API over
  HTTPS — supply a bot token and admin chat ID to receive them.

You must still supply your own: Razorpay account/keys, Google OAuth
credentials, a Telegram bot token (if you want live notifications), SMTP
credentials (if you want verification/reset emails sent), and your real
business contact details via environment variables.
