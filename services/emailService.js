const nodemailer = require('nodemailer');
const config = require('../config/config');

let transporter = null;
if (config.smtp.enabled) {
  transporter = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.port === 465,
    auth: { user: config.smtp.user, pass: config.smtp.pass },
  });
}

async function sendMail({ to, subject, html, text }) {
  if (!transporter) {
    // eslint-disable-next-line no-console
    console.warn(`[email] SMTP not configured. Skipped email to ${to}: "${subject}"`);
    return { skipped: true };
  }
  return transporter.sendMail({
    from: config.smtp.from,
    to,
    subject,
    html,
    text,
  });
}

async function sendVerificationEmail(user, token) {
  const link = `${config.appUrl}/api/auth/verify-email?token=${token}`;
  await sendMail({
    to: user.email,
    subject: `Verify your ${config.brand.name} account`,
    html: `<p>Hi ${user.full_name},</p>
           <p>Please verify your email address for ${config.brand.name} by clicking the link below:</p>
           <p><a href="${link}">${link}</a></p>
           <p>This link expires in 24 hours. If you did not create this account, you can ignore this email.</p>`,
    text: `Verify your email: ${link}`,
  });
}

async function sendPasswordResetEmail(user, token) {
  const link = `${config.appUrl}/reset-password.html?token=${token}`;
  await sendMail({
    to: user.email,
    subject: `Reset your ${config.brand.name} password`,
    html: `<p>Hi ${user.full_name},</p>
           <p>We received a request to reset your password. Click the link below to choose a new one:</p>
           <p><a href="${link}">${link}</a></p>
           <p>This link expires in 1 hour. If you did not request this, you can safely ignore this email.</p>`,
    text: `Reset your password: ${link}`,
  });
}

module.exports = { sendMail, sendVerificationEmail, sendPasswordResetEmail };
