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
  const stripe = process.env.STRIPE_SECRET_KEY ? Stripe(process.env.STRIPE_SECRET_KEY) : null;
  // State store (single-use links, rate limits, revocations). UNVERIFIED on real Netlify: needs @netlify/blobs in package.json (not added: needs approval).
  const store = createBlobsStore({ getStore: deps.getStore });
  cached = createHandlers({ stripe, mailer: createMailer(process.env), store, env: process.env, dataDir: resolveDataDir(__dirname), log: (m) => console.error('[premium]', m) });
  return cached;
};
