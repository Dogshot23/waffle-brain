'use strict';
// ─────────────────────────────────────────────
//  WaffleBrain: Premium content access (core). LOCAL RELEASE CANDIDATE, not deployed.
//  Pure logic with everything outside injected (Stripe client, mailer, clock, environment),
//  so it can be tested with mocked payment records. Nothing here changes checkout,
//  Stripe settings, prices or the existing browser flag.
//
//  Entitlement source of truth: a paid, un-refunded Stripe Checkout Session for the Lifetime price.
//  Passes are signed (HMAC-SHA256) strings; paid content is AES-256-GCM encrypted at rest.
// ─────────────────────────────────────────────
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const OWNER_DAYS = 7;          // owner pass lifetime; refund/revoke takes effect at the next refresh
const OWNER_GRACE_DAYS = 14;   // an expired owner pass may still be refreshed for this long
const RESTORE_MINUTES = 30;    // emailed restore link lifetime
const CLASS_DEFAULT_DAYS = 14, CLASS_MAX_DAYS = 30;
const DAY = 86400;

const b64u = (b) => Buffer.from(b).toString('base64url');
const subkey = (secret, purpose) => crypto.createHash('sha256').update(String(secret) + '|' + purpose).digest();

function sign(payload, secret) {
  const body = b64u(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', subkey(secret, payload.typ)).update('wb1.' + body).digest('base64url');
  return `wb1.${body}.${sig}`;
}
// Returns { ok:true, payload } or { ok:false, reason } where reason is one of
// malformed | bad_signature | wrong_type | expired | wrong_scope
function verify(token, secret, nowSec, want = {}) {
  if (typeof token !== 'string' || token.length > 2000) return { ok: false, reason: 'malformed' };
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'wb1') return { ok: false, reason: 'malformed' };
  let payload;
  try { payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')); } catch (e) { return { ok: false, reason: 'malformed' }; }
  if (!payload || typeof payload !== 'object' || typeof payload.typ !== 'string' || typeof payload.exp !== 'number') return { ok: false, reason: 'malformed' };
  const expect = crypto.createHmac('sha256', subkey(secret, payload.typ)).update('wb1.' + parts[1]).digest();
  let given; try { given = Buffer.from(parts[2], 'base64url'); } catch (e) { return { ok: false, reason: 'malformed' }; }
  if (given.length !== expect.length || !crypto.timingSafeEqual(given, expect)) return { ok: false, reason: 'bad_signature' };
  if (want.typ && payload.typ !== want.typ) return { ok: false, reason: 'wrong_type' };
  if (nowSec > payload.exp + (want.graceSeconds || 0)) return { ok: false, reason: 'expired' };
  if (want.scope !== undefined && payload.scope !== want.scope) return { ok: false, reason: 'wrong_scope' };
  return { ok: true, payload };
}

// ── content at rest ──
function contentKey(env) {
  const k = Buffer.from(String(env.PREMIUM_CONTENT_KEY || ''), 'base64');
  if (k.length !== 32) throw new Error('PREMIUM_CONTENT_KEY must be 32 bytes, base64');
  return k;
}
function encryptJson(obj, key) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return Buffer.concat([Buffer.from('WBP1'), iv, c.getAuthTag(), ct]);
}
function decryptJson(buf, key) {
  if (buf.slice(0, 4).toString() !== 'WBP1') throw new Error('bad blob');
  const d = crypto.createDecipheriv('aes-256-gcm', key, buf.slice(4, 16)); d.setAuthTag(buf.slice(16, 32));
  return JSON.parse(Buffer.concat([d.update(buf.slice(32)), d.final()]).toString('utf8'));
}

// ── entitlement from Stripe records (read-only calls) ──
async function sessionEntitled(stripe, sessionId, priceId) {
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(String(sessionId))) return { ok: false, reason: 'bad_session_id' };
  let s;
  try { s = await stripe.checkout.sessions.retrieve(sessionId, { expand: ['line_items', 'payment_intent.latest_charge'] }); } catch (e) { return { ok: false, reason: 'not_found' }; }
  if (!s || s.mode !== 'payment' || s.payment_status !== 'paid') return { ok: false, reason: 'not_paid' };
  const items = (s.line_items && s.line_items.data) || [];
  if (priceId && !items.some((i) => i.price && i.price.id === priceId)) return { ok: false, reason: 'wrong_product' };
  const ch = s.payment_intent && s.payment_intent.latest_charge;
  if (ch && (ch.refunded === true || (ch.amount_refunded || 0) > 0)) return { ok: false, reason: 'refunded' };
  return { ok: true, session: s };
}
// Scans completed sessions (documented list API, newest first), bounded to maxPages x 100.
async function findEntitledByEmail(stripe, email, priceId, maxPages = 10) {
  const want = String(email).trim().toLowerCase(); let after, pages = 0;
  while (pages++ < maxPages) {
    const page = await stripe.checkout.sessions.list({ status: 'complete', limit: 100, ...(after ? { starting_after: after } : {}) });
    for (const s of page.data) {
      const e = s.customer_details && s.customer_details.email;
      if (e && e.trim().toLowerCase() === want) { const r = await sessionEntitled(stripe, s.id, priceId); if (r.ok) return r.session; }
    }
    if (!page.has_more || !page.data.length) break;
    after = page.data[page.data.length - 1].id;
  }
  return null;
}

function createHandlers({ stripe, mailer, env, now = () => Math.floor(Date.now() / 1000), dataDir }) {
  const secret = env.PREMIUM_TOKEN_SECRET, priceId = env.PRICE_ID, siteUrl = env.SITE_URL || 'https://wafflebrain.com';
  const H = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store, max-age=0', 'Netlify-CDN-Cache-Control': 'no-store',
    'Pragma': 'no-cache', 'Vary': 'Authorization', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' };
  const out = (code, body, extra) => ({ statusCode: code, headers: { ...H, ...(extra || {}) }, body: JSON.stringify(body) });
  const bearer = (e) => { const h = (e.headers && (e.headers.authorization || e.headers.Authorization)) || ''; const m = /^Bearer (\S+)$/.exec(h); return m ? m[1] : ''; };
  const readBody = (e) => { if (e.body && e.body.length > 2048) return null; try { return JSON.parse(e.body || '{}') || {}; } catch (x) { return null; } };
  const guard = (e, method) => (e.httpMethod !== method ? out(405, { error: 'method_not_allowed' }, { Allow: method }) : (!secret ? out(500, { error: 'not_configured' }) : null));
  const ownerPass = (sid) => { const t = now(); return { token: sign({ typ: 'owner', sid, iat: t, exp: t + OWNER_DAYS * DAY }, secret), expiresAt: t + OWNER_DAYS * DAY }; };
  let catalogueCache;
  const loadBlob = (name) => decryptJson(fs.readFileSync(path.join(dataDir, name + '.enc')), contentKey(env));
  const catalogue = () => catalogueCache || (catalogueCache = loadBlob('catalogue'));

  return {
    // POST {email}: emails a restore link if (and only if) a paid, un-refunded purchase exists. Always the same reply.
    async restore(e) {
      const g = guard(e, 'POST'); if (g) return g;
      const b = readBody(e); const email = b && typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
      const generic = out(200, { ok: true, message: 'If we find a purchase for that email address, we have sent a link to it. It works for 30 minutes.' });
      if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email) || email.length > 254) return out(400, { error: 'bad_email' });
      const s = await findEntitledByEmail(stripe, email, priceId);
      if (s) { const t = now(); const link = `${siteUrl}/premium/#r=${sign({ typ: 'restore', sid: s.id, iat: t, exp: t + RESTORE_MINUTES * 60 }, secret)}`; await mailer.send({ to: email, subject: 'Your WaffleBrain Premium access link', text: `Open this link within 30 minutes to unlock the new Premium Cambridge practice on this browser:\n\n${link}\n\nIf you did not ask for this, ignore this email.` }); }
      return generic;
    },
    // POST {restore} (emailed token) or {session_id}: returns an owner pass if Stripe still shows a valid purchase.
    async claim(e) {
      const g = guard(e, 'POST'); if (g) return g;
      const b = readBody(e); if (!b) return out(400, { error: 'bad_request' });
      let sid;
      if (typeof b.restore === 'string') { const v = verify(b.restore, secret, now(), { typ: 'restore' }); if (!v.ok) return out(401, { error: v.reason === 'expired' ? 'expired' : 'invalid_token' }); sid = v.payload.sid; }
      else if (typeof b.session_id === 'string') sid = b.session_id;
      else return out(400, { error: 'bad_request' });
      const r = await sessionEntitled(stripe, sid, priceId); if (!r.ok) return out(403, { error: 'no_purchase' });
      return out(200, ownerPass(sid));
    },
    // POST with an owner pass (valid or recently expired): re-checks Stripe, then issues a new owner pass.
    async refresh(e) {
      const g = guard(e, 'POST'); if (g) return g;
      const v = verify(bearer(e), secret, now(), { typ: 'owner', graceSeconds: OWNER_GRACE_DAYS * DAY }); if (!v.ok) return out(401, { error: v.reason === 'expired' ? 'expired' : 'invalid_token' });
      const r = await sessionEntitled(stripe, v.payload.sid, priceId); if (!r.ok) return out(403, { error: 'no_purchase' });
      return out(200, ownerPass(v.payload.sid));
    },
    // POST {item, days?} with an owner pass: a temporary link pass for ONE item. Class passes cannot create passes.
    async share(e) {
      const g = guard(e, 'POST'); if (g) return g;
      const v = verify(bearer(e), secret, now(), { typ: 'owner' }); if (!v.ok) return out(401, { error: v.reason === 'expired' ? 'expired' : 'invalid_token' });
      const b = readBody(e); if (!b || typeof b.item !== 'string') return out(400, { error: 'bad_request' });
      const it = catalogue().items.find((x) => x.id === b.item); if (!it || it.free) return out(404, { error: 'not_found' });
      const days = Math.min(Math.max(parseInt(b.days, 10) || CLASS_DEFAULT_DAYS, 1), CLASS_MAX_DAYS), t = now();
      return out(200, { token: sign({ typ: 'class', scope: it.id, iat: t, exp: t + days * DAY }, secret), item: it.id, expiresAt: t + days * DAY });
    },
    // GET ?list=1 or ?item=ID. Free samples need no pass. Paid items need an owner pass or a class pass for that item.
    async content(e) {
      if (e.httpMethod !== 'GET') return out(405, { error: 'method_not_allowed' }, { Allow: 'GET' });
      if (!secret) return out(500, { error: 'not_configured' });
      const q = e.queryStringParameters || {};
      if (q.list) return out(200, { items: catalogue().items.map(({ id, kind, level, title, free }) => ({ id, kind, level, title, free: !!free })) });
      const it = typeof q.item === 'string' ? catalogue().items.find((x) => x.id === q.item) : null; if (!it) return out(404, { error: 'not_found' });
      if (!it.free) {
        const tok = bearer(e); if (!tok) return out(401, { error: 'no_pass' });
        let v = verify(tok, secret, now(), { typ: 'owner' });
        if (!v.ok && v.reason === 'wrong_type') v = verify(tok, secret, now(), { typ: 'class', scope: it.id });
        if (!v.ok) return out(v.reason === 'wrong_scope' ? 403 : 401, { error: v.reason === 'expired' ? 'expired' : v.reason === 'wrong_scope' ? 'forbidden' : 'invalid_token' });
      }
      return out(200, loadBlob(it.id));
    },
  };
}
module.exports = { sign, verify, encryptJson, decryptJson, contentKey, sessionEntitled, findEntitledByEmail, createHandlers, OWNER_DAYS, RESTORE_MINUTES, CLASS_MAX_DAYS };
