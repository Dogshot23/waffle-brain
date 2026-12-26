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
const { restoreEmail } = require('./email');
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
  let given; try { given = Buffer.from(parts[2], 'base64url'); } catch (e) { return { ok: false, reason: 'malformed' }; }
  const secrets = (Array.isArray(secret) ? secret : [secret]).filter(Boolean);       // current secret first, then the previous one while rotating
  const good = secrets.some((sc) => { const expect = crypto.createHmac('sha256', subkey(sc, payload.typ)).update('wb1.' + parts[1]).digest(); return given.length === expect.length && crypto.timingSafeEqual(given, expect); });
  if (!good) return { ok: false, reason: 'bad_signature' };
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
// Binary version (protected photographs): same WBP1 container, bytes in and bytes out.
function encryptBuf(data, key) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(data), c.final()]);
  return Buffer.concat([Buffer.from('WBP1'), iv, c.getAuthTag(), ct]);
}
function decryptBuf(buf, key) {
  if (buf.slice(0, 4).toString() !== 'WBP1') throw new Error('bad blob');
  const d = crypto.createDecipheriv('aes-256-gcm', key, buf.slice(4, 16)); d.setAuthTag(buf.slice(16, 32));
  return Buffer.concat([d.update(buf.slice(32)), d.final()]);
}
function decryptJson(buf, key) {
  if (buf.slice(0, 4).toString() !== 'WBP1') throw new Error('bad blob');
  const d = crypto.createDecipheriv('aes-256-gcm', key, buf.slice(4, 16)); d.setAuthTag(buf.slice(16, 32));
  return JSON.parse(Buffer.concat([d.update(buf.slice(32)), d.final()]).toString('utf8'));
}

// ── entitlement from Stripe records (read-only calls) ──
// Short, non-secret label for a Stripe/Node error (class or code only, letters only) so logs say WHY something is unavailable without exposing anything.
const errTag = (e) => String((e && (e.code || e.type || e.name)) || 'error').replace(/[^A-Za-z_]/g, '').toLowerCase().slice(0, 48);
async function sessionEntitled(stripe, sessionId, priceId, log = () => {}) {
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(String(sessionId))) return { ok: false, reason: 'bad_session_id' };
  let s;
  try { s = await stripe.checkout.sessions.retrieve(sessionId, { expand: ['line_items', 'payment_intent.latest_charge'] }); } catch (e) { const nf = e && (e.code === 'resource_missing' || e.statusCode === 404); if (!nf) log('stripe_error_' + errTag(e)); return { ok: false, reason: nf ? 'not_found' : 'unavailable' }; }
  if (!s || s.mode !== 'payment' || s.payment_status !== 'paid') return { ok: false, reason: 'not_paid' };
  const items = (s.line_items && s.line_items.data) || [];
  const prices = String(priceId || '').split(',').map((x) => x.trim()).filter(Boolean);       // PRICE_ID may list older Lifetime prices too, comma separated
  if (!prices.length) return { ok: false, reason: 'not_configured' };                         // no price configured: refuse everything rather than accept any paid session
  if (!items.some((i) => i.price && prices.includes(i.price.id))) return { ok: false, reason: 'wrong_product' };
  const ch = s.payment_intent && s.payment_intent.latest_charge;
  // Policy: a FULL refund or an open/lost dispute ends access; a partial (goodwill) refund does not.
  // Compare the charge's own amounts (same currency as amount_refunded). The session's amount_total can be in the buyer's presentment currency (e.g. EUR with adaptive pricing).
  if (ch && (ch.refunded === true || ch.disputed === true || (ch.amount && (ch.amount_refunded || 0) >= ch.amount))) return { ok: false, reason: 'refunded' };
  return { ok: true, session: s };
}
// Scans completed sessions (documented list API, newest first), bounded to maxPages x 100.
async function findEntitledByEmail(stripe, email, priceId, maxPages = 10, log = () => {}) {
  const want = String(email).trim().toLowerCase(); let after, pages = 0;
  while (pages++ < maxPages) {
    const page = await stripe.checkout.sessions.list({ status: 'complete', limit: 100, ...(after ? { starting_after: after } : {}) });
    for (const s of page.data) {
      const e = (s.customer_details && s.customer_details.email) || s.customer_email;
      if (e && e.trim().toLowerCase() === want) { const r = await sessionEntitled(stripe, s.id, priceId, log); if (r.ok) return r.session; if (r.reason === 'unavailable') throw Object.assign(new Error('stripe_unavailable'), { unavailable: true }); }
    }
    if (!page.has_more || !page.data.length) break;
    after = page.data[page.data.length - 1].id;
    if (pages >= maxPages) log('scan_limit_reached');     // the buyer may be further back than we looked: they need the owner's manual link
  }
  return null;
}

// Where the encrypted files are once Netlify has bundled the function (found by testing on a real preview: the bundle's own folder is NOT where included_files land).
function resolveDataDir(here) {
  const root = process.env.LAMBDA_TASK_ROOT || process.cwd();
  const c = [path.join(root, 'netlify', 'functions', '_premium', 'data'), path.join(here || '', 'data'), path.join(here || '', '_premium', 'data'), path.join(root, '_premium', 'data')];
  return c.find((d) => fs.existsSync(path.join(d, 'catalogue.enc'))) || c[0];
}
const SESSION_CLAIM_HOURS = 24;   // a checkout session id can be claimed directly only this soon after purchase, and only once
const RL = { emailPerHour: 3, ipPerHour: 10 };
const sha = (secret, v) => crypto.createHmac('sha256', subkey(secret, 'rl')).update(String(v)).digest('hex').slice(0, 24);

function createHandlers({ stripe, mailer, store, env, now = () => Math.floor(Date.now() / 1000), dataDir, log = () => {} }) {
  const secret = env.PREMIUM_TOKEN_SECRET, priceId = env.PRICE_ID, siteUrl = env.SITE_URL || 'https://wafflebrain.com';
  const secrets = [secret, env.PREMIUM_TOKEN_SECRET_PREVIOUS].filter(Boolean), dailyCap = parseInt(env.MAIL_DAILY_CAP, 10) || 80;
  const H = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store, max-age=0', 'Netlify-CDN-Cache-Control': 'no-store',
    'Pragma': 'no-cache', 'Vary': 'Authorization', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' };
  const out = (code, body, extra) => ({ statusCode: code, headers: { ...H, ...(extra || {}) }, body: JSON.stringify(body) });
  const unavailable = () => out(503, { error: 'unavailable', message: 'We cannot check this right now. Nothing is lost: please try again in a few minutes.' }, { 'Retry-After': '120' });
  const bearer = (e) => { const h = (e.headers && (e.headers.authorization || e.headers.Authorization)) || ''; const m = /^Bearer (\S+)$/.exec(h); return m ? m[1] : ''; };
  const readBody = (e) => { if (e.body && e.body.length > 2048) return null; try { return JSON.parse(e.body || '{}') || {}; } catch (x) { return null; } };
  const configured = !!secret && String(secret).length >= 32 && !!priceId;      // too-short signing secret or no price: fail closed
  const guard = (e, method) => (e.httpMethod !== method ? out(405, { error: 'method_not_allowed' }, { Allow: method }) : (!configured ? out(500, { error: 'not_configured' }) : null));
  const jti = () => crypto.randomBytes(12).toString('base64url');
  // vt = when Stripe last confirmed the purchase. Outage passes keep the old vt, so they can never stretch access past vt + 21 days.
  const ownerPass = (sid, vt, expOverride) => { const t = now(), exp = expOverride || t + OWNER_DAYS * DAY; return { token: sign({ typ: 'owner', sid, jti: jti(), iat: t, vt: vt || t, exp }, secret), expiresAt: exp }; };
  const ipOf = (e) => { const h = e.headers || {}; return h['x-nf-client-connection-ip'] || String(h['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown'; };
  // Revocation is checked on every paid request. If the state store is down this FAILS OPEN on purpose: passes already issued keep working
  // (they are short-lived and refreshes re-check Stripe), so a store outage never locks paying customers out.
  const revoked = async (p) => { try { return !!((p.jti && await store.get('rev/jti/' + p.jti)) || (p.sid && await store.get('rev/sid/' + p.sid))); } catch (x) { log('store_unavailable_on_revocation_check'); return false; } };
  // Atomic limiter: each allowed request must CLAIM one of `limit` numbered slots for the current window with a create-only write, so simultaneous
  // requests cannot all slip through (found on the real preview: a read-then-write counter let 14 of 30 simultaneous requests through a limit of 3).
  const hit = async (key, limit, windowSec) => {
    const w = Math.floor(now() / windowSec), base = `rl/${key}/${w}`; let start = 0;
    if (limit > 10) { const h = await store.get(base + '/h'); start = Math.max(0, (h || 0) - 3); }       // big limits: start near the last claimed slot (a hint only; the slots stay authoritative)
    for (let i = start; i < limit; i++) { if (await store.setIfNew(`${base}/${i}`, 1, windowSec * 2)) { if (limit > 10) await store.set(base + '/h', i + 1, windowSec * 2); return true; } }
    return false;
  };
  let catalogueCache;
  const loadBlob = (name) => decryptJson(fs.readFileSync(path.join(dataDir, name + '.enc')), contentKey(env));
  const catalogue = () => catalogueCache || (catalogueCache = loadBlob('catalogue'));
  const tokErr = (v) => out(v.reason === 'wrong_scope' ? 403 : 401, { error: v.reason === 'expired' ? 'expired' : v.reason === 'wrong_scope' ? 'forbidden' : 'invalid_token' });

  return {
    // POST {email}: emails a single-use restore link if (and only if) a paid, un-refunded purchase exists. The limits apply BEFORE the lookup,
    // so the reply never depends on whether the email has a purchase.
    async restore(e) {
      const g = guard(e, 'POST'); if (g) return g;
      const b = readBody(e); const email = b && typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
      if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email) || email.length > 254) return out(400, { error: 'bad_email' });
      try {
        const ok = (await hit('em/' + sha(secret, email), RL.emailPerHour, 3600)) && (await hit('ip/' + sha(secret, ipOf(e)), RL.ipPerHour, 3600)) && (await hit('day', dailyCap, 86400));
        if (!ok) return out(429, { error: 'rate_limited', message: 'Too many requests. Please wait an hour and try once more.' }, { 'Retry-After': '3600' });
      } catch (x) { log('store_unavailable_on_restore'); return unavailable(); }       // cannot rate-limit, so do not send mail
      let s; try { s = await findEntitledByEmail(stripe, email, priceId, 10, log); } catch (x) { log('stripe_unavailable_on_restore_' + errTag(x)); return unavailable(); }
      if (s) {
        const t = now(); const link = `${siteUrl}/premium/#r=${sign({ typ: 'restore', sid: s.id, jti: jti(), iat: t, exp: t + RESTORE_MINUTES * 60 }, secret)}`;
        const mail = restoreEmail({ link, minutes: RESTORE_MINUTES, siteUrl });
        try { await mailer.send({ to: email, subject: mail.subject, text: mail.text, html: mail.html, idempotencyKey: 'restore-' + link.slice(-24) }); }
        catch (x) { log(/_429$/.test(String(x && x.message)) ? 'mail_quota_reached' : 'mail_failed'); }                                               // same reply either way; the owner's manual route covers it
      }
      return out(200, { ok: true, message: 'If we find a purchase for that email address, we have sent a link to it. It works once, for 30 minutes.' });
    },
    // POST {restore} (emailed token, single use) or {session_id} (fresh purchase only, once): returns an owner pass if Stripe still shows a valid purchase.
    async claim(e) {
      const g = guard(e, 'POST'); if (g) return g;
      const b = readBody(e); if (!b) return out(400, { error: 'bad_request' });
      let sid, useKey, useTtl;
      if (typeof b.restore === 'string') {
        const v = verify(b.restore, secrets, now(), { typ: 'restore' }); if (!v.ok) return tokErr(v);
        sid = v.payload.sid; useKey = 'used/' + v.payload.jti; useTtl = RESTORE_MINUTES * 60 + 3600;
      } else if (typeof b.session_id === 'string') { sid = b.session_id; useKey = 'sidclaim/' + sid; useTtl = 0; }
      else return out(400, { error: 'bad_request' });
      const r = await sessionEntitled(stripe, sid, priceId, log);
      if (!r.ok) return r.reason === 'unavailable' ? unavailable() : out(403, { error: 'no_purchase' });
      if (typeof b.session_id === 'string' && now() - (r.session.created || 0) > SESSION_CLAIM_HOURS * 3600) return out(403, { error: 'use_email_restore', message: 'This purchase is not new. Use "Restore my purchase" with your purchase email.' });
      try { if (!(await store.setIfNew(useKey, 1, useTtl))) return out(401, { error: 'used', message: 'This link has already been used. Request a new one.' }); } catch (x) { log('store_unavailable_on_claim'); return unavailable(); }
      return out(200, ownerPass(sid));
    },
    // POST with an owner pass (valid or recently expired): re-checks Stripe, then issues a new owner pass. If Stripe is unreachable the OLD pass simply keeps working until it expires.
    async refresh(e) {
      const g = guard(e, 'POST'); if (g) return g;
      const v = verify(bearer(e), secrets, now(), { typ: 'owner', graceSeconds: OWNER_GRACE_DAYS * DAY }); if (!v.ok) return tokErr(v);
      if (await revoked(v.payload)) return out(403, { error: 'no_purchase' });
      const r = await sessionEntitled(stripe, v.payload.sid, priceId, log);
      if (!r.ok && r.reason === 'unavailable') {
        // Bounded outage grace: a customer whose purchase Stripe confirmed within the last 21 days and whose pass has just run out gets a 24-hour pass.
        const vt = v.payload.vt || v.payload.iat, t = now();
        if (t > v.payload.exp && t - vt <= (OWNER_DAYS + OWNER_GRACE_DAYS) * DAY) return out(200, { ...ownerPass(v.payload.sid, vt, Math.min(t + DAY, vt + (OWNER_DAYS + OWNER_GRACE_DAYS) * DAY)), degraded: true });
        return unavailable();
      }
      if (!r.ok) return out(403, { error: 'no_purchase' });
      return out(200, ownerPass(v.payload.sid));
    },
    // POST {item, days?} with an owner pass: a temporary link pass for ONE item. Class passes cannot create passes.
    async share(e) {
      const g = guard(e, 'POST'); if (g) return g;
      const v = verify(bearer(e), secrets, now(), { typ: 'owner' }); if (!v.ok) return tokErr(v);
      if (await revoked(v.payload)) return out(403, { error: 'no_purchase' });
      const b = readBody(e); if (!b || typeof b.item !== 'string') return out(400, { error: 'bad_request' });
      const it = catalogue().items.find((x) => x.id === b.item); if (!it || it.free) return out(404, { error: 'not_found' });
      const days = Math.min(Math.max(parseInt(b.days, 10) || CLASS_DEFAULT_DAYS, 1), CLASS_MAX_DAYS), t = now();
      return out(200, { token: sign({ typ: 'class', scope: it.id, sid: v.payload.sid, jti: jti(), iat: t, exp: t + days * DAY }, secret), item: it.id, expiresAt: t + days * DAY });
    },
    // POST {token} with an owner pass: switches off a class link that the same owner created.
    async revoke(e) {
      const g = guard(e, 'POST'); if (g) return g;
      const v = verify(bearer(e), secrets, now(), { typ: 'owner' }); if (!v.ok) return tokErr(v);
      const b = readBody(e); if (!b || typeof b.token !== 'string') return out(400, { error: 'bad_request' });
      const c = verify(b.token, secrets, 0, { typ: 'class' }); if (!c.ok || c.payload.sid !== v.payload.sid || !c.payload.jti) return out(403, { error: 'forbidden' });
      try { await store.set('rev/jti/' + c.payload.jti, 1, Math.max(c.payload.exp - now(), 0) + 86400); } catch (x) { return unavailable(); }
      return out(200, { ok: true });
    },
    // GET ?list=1 or ?item=ID. Free samples need no pass. Paid items need an owner pass or a class pass for that item. Never calls Stripe, so a Stripe outage cannot block a valid pass.
    async content(e) {
      if (e.httpMethod !== 'GET') return out(405, { error: 'method_not_allowed' }, { Allow: 'GET' });
      if (!configured) return out(500, { error: 'not_configured' });
      const q = e.queryStringParameters || {};
      try { catalogue(); } catch (x) { log('content_unreadable_' + errTag(x) + (/32 bytes/.test(String(x && x.message)) ? '_key_not_32_bytes' : '')); return out(500, { error: 'not_configured' }); }       // unreadable content (wrong key): a clear 500, never a crash
      if (q.list) return out(200, { items: catalogue().items.map(({ id, kind, level, title, topic, free }) => ({ id, kind, level, title, topic, free: !!free })) });      // no image list here
      const it = typeof q.item === 'string' ? catalogue().items.find((x) => x.id === q.item) : null; if (!it) return out(404, { error: 'not_found' });
      if (!it.free) {
        const tok = bearer(e); if (!tok) return out(401, { error: 'no_pass' });
        let v = verify(tok, secrets, now(), { typ: 'owner' });
        if (!v.ok && v.reason === 'wrong_type') v = verify(tok, secrets, now(), { typ: 'class', scope: it.id });
        if (!v.ok) return tokErr(v);
        if (await revoked(v.payload)) return out(401, { error: 'revoked' });
      }
      if (q.img !== undefined) {         // protected photograph: ?item=ID&img=a|b|c&size=std|lg (same pass rules as the item itself). A mock test may ask for the photographs of its own Part 2 items with &of=ITEM. Answers {src:'data:image/webp;base64,...'}
        if (!/^[abc]$/.test(String(q.img)) || !/^(std|lg)?$/.test(String(q.size || ''))) return out(400, { error: 'bad_request' });
        let host = it;
        if (q.of !== undefined) { host = typeof q.of === 'string' && Array.isArray(it.p2) && it.p2.includes(q.of) ? catalogue().items.find((x) => x.id === q.of) : null; if (!host) return out(404, { error: 'not_found' }); }
        if (!host.images || !host.images.some((x) => x.k === q.img)) return out(404, { error: 'not_found' });
        try { return out(200, { src: 'data:image/webp;base64,' + decryptBuf(fs.readFileSync(path.join(dataDir, host.id + '.' + q.img + '.' + (q.size || 'std') + '.img.enc')), contentKey(env)).toString('base64') }); }
        catch (x) { log('image_unreadable_' + errTag(x)); return out(500, { error: 'not_configured' }); }
      }
      try { return out(200, loadBlob(it.id)); } catch (x) { log('content_unreadable_' + errTag(x) + (/32 bytes/.test(String(x && x.message)) ? '_key_not_32_bytes' : '')); return out(500, { error: 'not_configured' }); }
    },
  };
}
module.exports = { sign, verify, encryptJson, decryptJson, encryptBuf, decryptBuf, contentKey, sessionEntitled, findEntitledByEmail, createHandlers, resolveDataDir, OWNER_DAYS, RESTORE_MINUTES, CLASS_MAX_DAYS, RL };
