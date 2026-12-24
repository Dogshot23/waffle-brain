'use strict';
// Builds the real handlers for Netlify from environment variables. Read-only Stripe calls only.
// Needs: STRIPE_SECRET_KEY, PRICE_ID (both already exist), plus NEW: PREMIUM_TOKEN_SECRET, PREMIUM_CONTENT_KEY
// (and MAIL_* once an email provider is approved; see mailer.js).
const path = require('path');
const { createHandlers } = require('./core');
const { createMailer } = require('./mailer');
const { createBlobsStore } = require('./store');
let cached;
module.exports = function runtime(event) {
  if (cached) return cached;
  const Stripe = require('stripe');
  const stripe = process.env.STRIPE_SECRET_KEY ? Stripe(process.env.STRIPE_SECRET_KEY) : null;
  // State store (single-use links, rate limits, revocations). UNVERIFIED on real Netlify: needs @netlify/blobs in package.json (not added: needs approval).
  const blobs = require('@netlify/blobs'); if (event && blobs.connectLambda) blobs.connectLambda(event);
  const store = createBlobsStore({ getStore: blobs.getStore });
  cached = createHandlers({ stripe, mailer: createMailer(process.env), store, env: process.env, dataDir: path.join(__dirname, 'data'), log: (m) => console.error('[premium]', m) });
  return cached;
};
