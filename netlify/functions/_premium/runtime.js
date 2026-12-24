'use strict';
// Builds the real handlers for Netlify from environment variables. Read-only Stripe calls only.
// Needs: STRIPE_SECRET_KEY, PRICE_ID (both already exist), plus NEW: PREMIUM_TOKEN_SECRET, PREMIUM_CONTENT_KEY
// (and MAIL_* once an email provider is approved; see mailer.js).
const path = require('path');
const { createHandlers } = require('./core');
const { createMailer } = require('./mailer');
let cached;
module.exports = function runtime() {
  if (cached) return cached;
  const Stripe = require('stripe');
  const stripe = process.env.STRIPE_SECRET_KEY ? Stripe(process.env.STRIPE_SECRET_KEY) : null;
  cached = createHandlers({ stripe, mailer: createMailer(process.env), env: process.env, dataDir: path.join(__dirname, 'data') });
  return cached;
};
