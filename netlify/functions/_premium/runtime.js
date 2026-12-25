'use strict';
// Builds the real handlers for Netlify from environment variables. Read-only Stripe calls only.
// Needs: PREMIUM_STRIPE_KEY (restricted, read-only), PRICE_ID, PREMIUM_TOKEN_SECRET, PREMIUM_CONTENT_KEY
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
  // There is NO fallback to STRIPE_SECRET_KEY: if PREMIUM_STRIPE_KEY is missing, Premium answers "not configured" and never touches the checkout key.
  // In production ONLY a restricted key (rk_live_, which is what Stripe's custom-permission keys start with) is accepted; any sk_ key (full access, including organisation keys) is refused.
  let stripeKey = process.env.PREMIUM_STRIPE_KEY || '';
  if (process.env.CONTEXT === 'production' && stripeKey && !/^rk_live_/.test(stripeKey)) { console.error('[premium] key refused: not a restricted live key'); stripeKey = ''; }
  // One-line configuration SHAPE report for the logs: lengths and yes/no only, never a value (the key prefix is shown only if it is one of Stripe's public prefixes).
  try {
    const e = process.env, pk = String(e.PREMIUM_STRIPE_KEY || ''), ck = String(e.PREMIUM_CONTENT_KEY || ''), ts = String(e.PREMIUM_TOKEN_SECRET || '');
    console.error('[premium] config ' + JSON.stringify({ content_key_bytes: Buffer.from(ck, 'base64').length, content_key_chars: ck.length, content_key_ws: /\s/.test(ck), token_secret_chars: ts.length, token_secret_ws: /\s/.test(ts), stripe_key_prefix: (/^(rk|sk)_(live|test)_/.exec(pk) || ['other'])[0], stripe_key_chars: pk.length, stripe_key_ws: /\s/.test(pk), price_ids: String(e.PRICE_ID || '').split(',').filter(Boolean).length, resend_key_set: !!e.RESEND_API_KEY, mail_from_set: !!e.MAIL_FROM, context: e.CONTEXT || 'unset' }));
  } catch (x) { /* never block */ }
  const stripe = stripeKey ? new Stripe(stripeKey) : null;       // `new`: in the ES-module wrappers the stripe package is a class (calling it without new throws; found by the real-Stripe preview test)
  // State store (single-use links, rate limits, revocations). UNVERIFIED on real Netlify: @netlify/blobs is in package.json (approved 24 Dec).
  const store = createBlobsStore({ getStore: deps.getStore });
  cached = createHandlers({ stripe, mailer: createMailer(process.env), store, env: process.env, dataDir: resolveDataDir(__dirname), log: (m) => console.error('[premium]', m) });
  return cached;
};
