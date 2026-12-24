'use strict';
// Builds the real handlers for Netlify from environment variables. Read-only Stripe calls only.
// Needs: STRIPE_SECRET_KEY, PRICE_ID (both already exist), plus NEW: PREMIUM_TOKEN_SECRET, PREMIUM_CONTENT_KEY
// (and MAIL_* once an email provider is approved; see mailer.js).
const path = require('path');
const { createHandlers, resolveDataDir } = require('./core');
const { createMailer } = require('./mailer');
const { createBlobsStore } = require('./store');
let cached;
module.exports = function runtime(deps) {      // deps = { getStore, Stripe }, imported by the function files so the bundler can see them
  if (cached) return cached;
  // Never serve SYNTHETIC test content from a production deploy (and never run without the manifest's say-so).
  try { const man = JSON.parse(require('fs').readFileSync(path.join(resolveDataDir(__dirname), 'MANIFEST.json'), 'utf8')); if (man.synthetic && process.env.CONTEXT === 'production') throw new Error('synthetic test content in a production build'); } catch (e) { if (/synthetic/.test(e.message)) throw e; }
  const Stripe = deps.Stripe;
  // Premium uses its OWN read-only Stripe key (PREMIUM_STRIPE_KEY: Checkout Sessions, PaymentIntents, Charges = Read). The checkout functions keep STRIPE_SECRET_KEY untouched.
  // If PREMIUM_STRIPE_KEY is absent we fall back to STRIPE_SECRET_KEY, so nothing changes where only the old variable exists.
  const stripeKey = process.env.PREMIUM_STRIPE_KEY || process.env.STRIPE_SECRET_KEY;
  const stripe = stripeKey ? new Stripe(stripeKey) : null;       // `new`: in the ES-module wrappers the stripe package is a class (calling it without new throws; found by the real-Stripe preview test)
  // State store (single-use links, rate limits, revocations). UNVERIFIED on real Netlify: @netlify/blobs is in package.json (approved 24 Dec).
  const store = createBlobsStore({ getStore: deps.getStore });
  cached = createHandlers({ stripe, mailer: createMailer(process.env), store, env: process.env, dataDir: resolveDataDir(__dirname), log: (m) => console.error('[premium]', m) });
  return cached;
};
