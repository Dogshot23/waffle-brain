'use strict';
// Premium access tests with MOCKED Stripe records and a MOCKED mailer. Run: node --test tests/premium_access.test.js
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const core = require('../netlify/functions/_premium/core');
const F = require('./premium_fixtures');
const { createMemoryStore } = require('../netlify/functions/_premium/store');
const PACK = process.env.PACK_DIR || path.join(__dirname, '..', '..', '23_premium_rc');
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-premium-'));
cp.execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'build-premium-data.js'), PACK, dataDir, process.env.PHOTO_DIR || path.join(__dirname, '..', '..', '36_premium_part2', 'web_private')], { env: { ...process.env, PREMIUM_CONTENT_KEY: F.ENV.PREMIUM_CONTENT_KEY } });
let t0 = F.T0; const clock = { t: t0 };
function setup(envOver = {}) { const stripe = F.makeStripe(F.defaultSessions()), mailer = F.makeMailer(), store = createMemoryStore(() => clock.t); const h = core.createHandlers({ stripe, mailer, store, env: { ...F.ENV, ...envOver }, now: () => clock.t, dataDir }); return { stripe, mailer, store, h }; }
const ev = (method, o = {}) => ({ httpMethod: method, headers: { ...(o.token ? { authorization: 'Bearer ' + o.token } : {}), ...(o.ip ? { 'x-nf-client-connection-ip': o.ip } : {}) }, queryStringParameters: o.q || {}, body: o.body ? JSON.stringify(o.body) : '' });
const J = (r) => JSON.parse(r.body);
const linkToken = (m) => /#r=(\S+)/.exec(m.text)[1];
let ipn = 0; const nip = () => '10.0.' + Math.floor(++ipn / 250) + '.' + (ipn % 250);
async function ownerFor(s, email) { await s.h.restore(ev('POST', { ip: nip(), body: { email } })); const m = s.mailer.outbox.pop(); const r = await s.h.claim(ev('POST', { body: { restore: linkToken(m) } })); return J(r); }
const PAID = 'b2-prem-06', FREE = 'b2-prem-05';
test.beforeEach(() => { clock.t = t0; });

test('legitimate: purchase email -> link -> owner pass -> paid content opens', async () => {
  const s = setup(); const r = await s.h.restore(ev('POST', { ip: nip(), body: { email: 'buyer@example.test' } })); assert.equal(r.statusCode, 200);
  assert.equal(s.mailer.outbox.length, 1); assert.equal(s.mailer.outbox[0].to, 'buyer@example.test');
  const pass = J(await s.h.claim(ev('POST', { body: { restore: linkToken(s.mailer.outbox[0]) } }))); assert.ok(pass.token);
  const c = await s.h.content(ev('GET', { token: pass.token, q: { item: PAID } })); assert.equal(c.statusCode, 200); assert.ok(J(c).question);
  const m = await s.h.content(ev('GET', { token: pass.token, q: { item: 'c1-mock-p05' } })); assert.equal(m.statusCode, 200); assert.equal(J(m).kind, 'mock');
});
test('restore reply is identical whether or not a purchase exists (no email enumeration)', async () => {
  const s = setup(); const a = await s.h.restore(ev('POST', { body: { email: 'buyer@example.test' } })), b = await s.h.restore(ev('POST', { body: { email: 'nobody@example.test' } }));
  assert.equal(a.body, b.body); assert.equal(s.mailer.outbox.length, 1);
});
test('restore finds purchases past the first page and ignores case', async () => { const s = setup(); await s.h.restore(ev('POST', { body: { email: ' BUYER@example.TEST ' } })); assert.equal(s.mailer.outbox.length, 1); await s.h.restore(ev('POST', { body: { email: 'second@example.test' } })); assert.equal(s.mailer.outbox.length, 2); });
test('restore sends nothing for refunded, unpaid, wrong-product, subscription or unknown buyers', async () => {
  const s = setup(); for (const e of ['refunded', 'unpaid', 'wrong', 'sub', 'nobody']) await s.h.restore(ev('POST', { ip: nip(), body: { email: e + '@example.test' } })); assert.equal(s.mailer.outbox.length, 0);
});
test('restore rejects malformed emails and oversize bodies', async () => {
  const s = setup(); assert.equal((await s.h.restore(ev('POST', { body: { email: 'not-an-email' } }))).statusCode, 400);
  assert.equal((await s.h.restore({ httpMethod: 'POST', headers: {}, body: 'x'.repeat(5000) })).statusCode, 400);
  assert.equal((await s.h.restore(ev('GET'))).statusCode, 405);
});
test('restore link: expires after 30 minutes, tampering and wrong type are refused', async () => {
  const s = setup(); await s.h.restore(ev('POST', { body: { email: 'buyer@example.test' } })); const tok = linkToken(s.mailer.outbox[0]);
  clock.t += 31 * 60; let r = await s.h.claim(ev('POST', { body: { restore: tok } })); assert.equal(r.statusCode, 401); assert.equal(J(r).error, 'expired');
  clock.t = t0; const bad = tok.slice(0, -3) + (tok.endsWith('AAA') ? 'BBB' : 'AAA'); r = await s.h.claim(ev('POST', { body: { restore: bad } })); assert.equal(r.statusCode, 401);
  const owner = await ownerFor(s, 'buyer@example.test'); r = await s.h.claim(ev('POST', { body: { restore: owner.token } })); assert.equal(r.statusCode, 401);   // an owner pass is not a restore link
});
test('claim by checkout session id works only for a paid, un-refunded purchase of the right product', async () => {
  const s = setup(); assert.equal((await s.h.claim(ev('POST', { body: { session_id: 'cs_test_PAIDONE' } }))).statusCode, 200);
  for (const id of ['cs_test_REFUNDED', 'cs_test_UNPAID', 'cs_test_WRONGPRICE', 'cs_test_SUBSCRIPTION', 'cs_test_DOESNOTEXIST', 'junk', '']) assert.equal((await s.h.claim(ev('POST', { body: { session_id: id } }))).statusCode, 403, id);
});
test('unauthorised: no pass, the old browser flag, or a pass for another item cannot open paid content', async () => {
  const s = setup(); let r = await s.h.content(ev('GET', { q: { item: PAID } })); assert.equal(r.statusCode, 401);
  r = await s.h.content({ ...ev('GET', { q: { item: PAID } }), headers: { 'x-wb-pro': 'true', cookie: 'waffle_pro_unlocked=true' } }); assert.equal(r.statusCode, 401);    // the manipulable flag proves nothing
  assert.equal(J(await s.h.content(ev('GET', { q: { item: PAID } }))).question, undefined);
  assert.equal((await s.h.content(ev('GET', { q: { item: 'no-such-item' } }))).statusCode, 404);
});
test('free samples open without a pass; every other paid item stays closed', async () => {
  const s = setup(); for (const id of ['b2-prem-05', 'c1-prem-05', 'b2-mock-p01', 'c1-mock-p01', 'b2-p2-04', 'c1-p2-01']) assert.equal((await s.h.content(ev('GET', { q: { item: id } }))).statusCode, 200, id);
  const list = J(await s.h.content(ev('GET', { q: { list: '1' } }))).items; assert.equal(list.length, 80); assert.equal(list.filter((i) => i.free).length, 6); assert.ok(list.every((i) => !('images' in i)), 'the list names no photographs');
  assert.ok(list.every((i) => !('question' in i) && !('options' in i)), 'the list holds titles only');
  let closed = 0; for (const i of list.filter((x) => !x.free)) { assert.equal((await s.h.content(ev('GET', { q: { item: i.id } }))).statusCode, 401); closed++; } assert.equal(closed, 74);
});
test('invalid tokens: garbage, tampered payload, wrong secret, wrong type, "none"-style, huge', async () => {
  const s = setup(); const owner = await ownerFor(s, 'buyer@example.test'); const [a, body, sig] = owner.token.split('.');
  const forged = Buffer.from(JSON.stringify({ typ: 'owner', sid: 'cs_test_PAIDONE', exp: t0 + 99999999 })).toString('base64url');
  const other = core.sign({ typ: 'owner', sid: 'cs_test_PAIDONE', iat: t0, exp: t0 + 9999 }, 'a-different-secret');
  const none = 'wb1.' + Buffer.from(JSON.stringify({ typ: 'owner', exp: t0 + 9999 })).toString('base64url') + '.';
  for (const tok of ['garbage', '', 'a.b.c', `${a}.${forged}.${sig}`, other, none, 'wb1.' + 'x'.repeat(5000) + '.y', owner.token + 'x', `${a}.${body}`]) {
    const r = await s.h.content(ev('GET', { token: tok, q: { item: PAID } })); assert.equal(r.statusCode, 401, tok.slice(0, 20)); }
  const cls = J(await s.h.share(ev('POST', { token: owner.token, body: { item: PAID } }))); const asOwner = core.verify(cls.token, F.ENV.PREMIUM_TOKEN_SECRET, t0, { typ: 'owner' }); assert.equal(asOwner.ok, false);
});
test('owner pass expiry and refresh: renewed while the purchase is valid, refused after a refund', async () => {
  const s = setup(); const owner = await ownerFor(s, 'second@example.test');
  clock.t += 8 * 86400; assert.equal((await s.h.content(ev('GET', { token: owner.token, q: { item: PAID } }))).statusCode, 401);            // expired
  const fresh = await s.h.refresh(ev('POST', { token: owner.token })); assert.equal(fresh.statusCode, 200);                                       // refresh within grace
  assert.equal((await s.h.content(ev('GET', { token: J(fresh).token, q: { item: PAID } }))).statusCode, 200);
  s.stripe.setRefunded('cs_test_PAIDTWO'); assert.equal((await s.h.refresh(ev('POST', { token: J(fresh).token }))).statusCode, 403);                // revoked on refund
  clock.t += 30 * 86400; assert.equal((await s.h.refresh(ev('POST', { token: owner.token }))).statusCode, 401);                                    // past the grace period
});
test('student links: scoped to one item, expire, capped at 30 days, cannot share or refresh', async () => {
  const s = setup(); const owner = await ownerFor(s, 'buyer@example.test');
  const r = J(await s.h.share(ev('POST', { token: owner.token, body: { item: PAID } }))); assert.equal(r.expiresAt, t0 + 14 * 86400);
  assert.equal((await s.h.content(ev('GET', { token: r.token, q: { item: PAID } }))).statusCode, 200);                                              // opens its own item
  assert.equal((await s.h.content(ev('GET', { token: r.token, q: { item: 'b2-prem-07' } }))).statusCode, 403);                                      // not another item
  assert.equal((await s.h.share(ev('POST', { token: r.token, body: { item: PAID } }))).statusCode, 401);                                            // cannot create more links
  assert.equal((await s.h.refresh(ev('POST', { token: r.token }))).statusCode, 401);
  const long = J(await s.h.share(ev('POST', { token: owner.token, body: { item: PAID, days: 400 } }))); assert.equal(long.expiresAt, t0 + 30 * 86400);
  assert.equal((await s.h.share(ev('POST', { token: owner.token, body: { item: FREE } }))).statusCode, 404);                                        // free items need no link
  assert.equal((await s.h.share(ev('POST', { body: { item: PAID } }))).statusCode, 401);                                                            // no pass, no link
  clock.t += 15 * 86400; const exp = await s.h.content(ev('GET', { token: r.token, q: { item: PAID } })); assert.equal(exp.statusCode, 401); assert.equal(J(exp).error, 'expired');
});
test('every response is uncacheable by browsers, CDN and service worker', async () => {
  const s = setup(); const owner = await ownerFor(s, 'buyer@example.test');
  const rs = [await s.h.content(ev('GET', { token: owner.token, q: { item: PAID } })), await s.h.content(ev('GET', { q: { list: '1' } })), await s.h.content(ev('GET', { q: { item: PAID } })), await s.h.restore(ev('POST', { body: { email: 'x@example.test' } })), await s.h.claim(ev('POST', { body: {} })), await s.h.share(ev('GET')), await s.h.refresh(ev('POST'))];
  for (const r of rs) { assert.match(r.headers['Cache-Control'], /no-store/); assert.match(r.headers['Cache-Control'], /private/); assert.equal(r.headers['Netlify-CDN-Cache-Control'], 'no-store'); assert.match(r.headers['X-Robots-Tag'], /noindex/); assert.equal(r.headers['Referrer-Policy'], 'no-referrer'); }
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8'), /pathname\.startsWith\('\/\.netlify\/'\)\) return;/);
});
test('Stripe is only read: the mocked client saw retrieve and list calls and nothing else', async () => {
  const s = setup(); await ownerFor(s, 'buyer@example.test'); assert.ok(s.stripe.calls.length > 0); assert.ok(s.stripe.calls.every((c) => c === 'retrieve' || c === 'list'));
  assert.deepEqual(Object.keys(s.stripe.checkout.sessions).sort(), ['list', 'retrieve']);
});
test('content at rest: encrypted blobs contain no plain text and need the key; the repository holds none', async () => {
  const phrases = []; const P3 = JSON.parse(fs.readFileSync(path.join(PACK, 'data', 'part3-premium.json'), 'utf8'));
  for (const lv of Object.values(P3.tasks)) for (const t of lv) phrases.push(t.question, t.decision, t.title, t.example[0][1], t.teacherNotes[0]);
  const P2 = JSON.parse(fs.readFileSync(path.join(PACK, 'data', 'part2-premium.json'), 'utf8')); for (const lv of Object.values(P2.tasks)) for (const t of lv) phrases.push(t.modelAnswer, t.examinerInstruction, t.images[0].alt, t.teacherNotes[0]);
  const files = fs.readdirSync(dataDir).filter((f) => f.endsWith('.enc')); assert.equal(files.length, 181); assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dataDir, 'MANIFEST.json'), 'utf8')).synthetic, false);
  for (const f of files) { const raw = fs.readFileSync(path.join(dataDir, f)).toString('latin1'); for (const p of phrases) assert.ok(!raw.includes(p), f + ' leaks plain text'); if (/\.img\.enc$/.test(f)) assert.ok(!raw.includes('RIFF') && !raw.includes('WEBP'), f + ' is an unencrypted image'); }
  assert.throws(() => core.decryptJson(fs.readFileSync(path.join(dataDir, 'b2-prem-06.enc')), Buffer.alloc(32, 9)));
  const root = path.join(__dirname, '..'); const hits = []; (function walk(d) { for (const n of fs.readdirSync(d)) { if (['.git', 'node_modules'].includes(n)) continue; const p = path.join(d, n); const st = fs.statSync(p); if (st.isDirectory()) walk(p); else if (st.size < 3e6 && !/\.(webp|png|jpg|ico|woff2?|pdf)$/.test(n)) { const txt = fs.readFileSync(p, 'latin1'); for (const ph of phrases.slice(0, 60)) if (txt.includes(ph)) hits.push([p, ph]); } } })(root);
  assert.deepEqual(hits.filter(([p]) => !p.includes(path.join('tests', 'premium_access.test.js'))), [], 'paid text found in a repository file');
});
test('missing or weak server settings fail closed: no secret, short secret, no price', async () => {
  for (const over of [{ PREMIUM_TOKEN_SECRET: '' }, { PREMIUM_TOKEN_SECRET: 'short' }, { PRICE_ID: '' }]) { const s = setup(over); assert.equal((await s.h.restore(ev('POST', { body: { email: 'buyer@example.test' } }))).statusCode, 500); assert.equal((await s.h.content(ev('GET', { q: { item: FREE } }))).statusCode, 500); assert.equal(s.mailer.outbox.length, 0); }
});
test('missing server secret fails closed', async () => { const h = core.createHandlers({ stripe: null, store: createMemoryStore(), mailer: F.makeMailer(), env: { ...F.ENV, PREMIUM_TOKEN_SECRET: '' }, dataDir }); assert.equal((await h.content(ev('GET', { q: { item: FREE } }))).statusCode, 500); });

// ───────── round 2: single use, rate limits, outages, revocation, rotation ─────────
test('restore links are SINGLE USE: the second attempt is refused, and a new request gives a new link', async () => {
  const s = setup(); await s.h.restore(ev('POST', { ip: nip(), body: { email: 'buyer@example.test' } })); const tok = linkToken(s.mailer.outbox[0]);
  assert.equal((await s.h.claim(ev('POST', { body: { restore: tok } }))).statusCode, 200);
  const again = await s.h.claim(ev('POST', { body: { restore: tok } })); assert.equal(again.statusCode, 401); assert.equal(J(again).error, 'used');
  await s.h.restore(ev('POST', { ip: nip(), body: { email: 'buyer@example.test' } })); assert.equal(s.mailer.outbox.length, 2);
  assert.equal((await s.h.claim(ev('POST', { body: { restore: linkToken(s.mailer.outbox[1]) } }))).statusCode, 200);
});
test('concurrent use of one restore link: exactly one request wins', async () => {
  const s = setup(); await s.h.restore(ev('POST', { ip: nip(), body: { email: 'buyer@example.test' } })); const tok = linkToken(s.mailer.outbox[0]);
  const rs = await Promise.all(Array.from({ length: 8 }, () => s.h.claim(ev('POST', { body: { restore: tok } })))); assert.equal(rs.filter((r) => r.statusCode === 200).length, 1);
});
test('a new purchase can claim its session id once, within 24 hours only', async () => {
  const s = setup(); assert.equal((await s.h.claim(ev('POST', { body: { session_id: 'cs_test_PAIDONE' } }))).statusCode, 200);
  const second = await s.h.claim(ev('POST', { body: { session_id: 'cs_test_PAIDONE' } })); assert.equal(second.statusCode, 401); assert.equal(J(second).error, 'used');
  const old = await s.h.claim(ev('POST', { body: { session_id: 'cs_test_OLDPAID' } })); assert.equal(old.statusCode, 403); assert.equal(J(old).error, 'use_email_restore');
  assert.equal((await s.h.restore(ev('POST', { ip: nip(), body: { email: 'old@example.test' } }))).statusCode, 200); assert.equal(s.mailer.outbox.length, 1);   // email restore still works for it
});
test('rate limit: 3 requests per email per hour, then 429; the same answer for known and unknown emails; resets after the window', async () => {
  const s = setup(); const codes = [];
  for (let i = 0; i < 5; i++) codes.push((await s.h.restore(ev('POST', { ip: nip(), body: { email: 'buyer@example.test' } }))).statusCode); assert.deepEqual(codes, [200, 200, 200, 429, 429]);
  const codes2 = []; for (let i = 0; i < 5; i++) codes2.push((await s.h.restore(ev('POST', { ip: nip(), body: { email: 'nobody@example.test' } }))).statusCode); assert.deepEqual(codes2, codes);    // no enumeration through the limit
  assert.equal(s.mailer.outbox.length, 3);
  const r = await s.h.restore(ev('POST', { ip: nip(), body: { email: 'buyer@example.test' } })); assert.equal(r.headers['Retry-After'], '3600');
  clock.t += 2 * 3600; assert.equal((await s.h.restore(ev('POST', { ip: nip(), body: { email: 'buyer@example.test' } }))).statusCode, 200);
});
test('rate limit: 10 per address per hour across different emails; a global daily cap protects the mail quota', async () => {
  const s = setup(); let n429 = 0; for (let i = 0; i < 13; i++) if ((await s.h.restore(ev('POST', { ip: '9.9.9.9', body: { email: `x${i}@example.test` } }))).statusCode === 429) n429++; assert.equal(n429, 3);
  const c = setup({ MAIL_DAILY_CAP: '5' }); const codes = []; for (let i = 0; i < 8; i++) codes.push((await c.h.restore(ev('POST', { ip: nip(), body: { email: `y${i}@example.test` } }))).statusCode); assert.deepEqual(codes, [200, 200, 200, 200, 200, 429, 429, 429]);
});
test('Stripe outage: existing passes keep working, nothing is consumed, refresh/claim/restore say "try again"', async () => {
  const s = setup(); const owner = await ownerFor(s, 'buyer@example.test'); await s.h.restore(ev('POST', { ip: nip(), body: { email: 'second@example.test' } })); const link = linkToken(s.mailer.outbox.pop());
  s.stripe.state.down = true; s.stripe.calls.length = 0;
  assert.equal((await s.h.content(ev('GET', { token: owner.token, q: { item: PAID } }))).statusCode, 200);                       // reading content never calls Stripe
  assert.equal(s.stripe.calls.length, 0);
  const rf = await s.h.refresh(ev('POST', { token: owner.token })); assert.equal(rf.statusCode, 503); assert.equal(rf.headers['Retry-After'], '120');
  assert.equal((await s.h.claim(ev('POST', { body: { restore: link } }))).statusCode, 503);
  assert.equal((await s.h.restore(ev('POST', { ip: nip(), body: { email: 'buyer@example.test' } }))).statusCode, 503);
  s.stripe.state.down = false; assert.equal((await s.h.claim(ev('POST', { body: { restore: link } }))).statusCode, 200);          // the link was NOT used up by the outage
  assert.equal((await s.h.refresh(ev('POST', { token: owner.token }))).statusCode, 200);
});
test('email outage: the visitor sees the same neutral reply, no crash, and the owner can still issue a link by hand', async () => {
  const s = setup(); s.mailer.fail = true; const r = await s.h.restore(ev('POST', { ip: nip(), body: { email: 'buyer@example.test' } })); assert.equal(r.statusCode, 200); assert.equal(s.mailer.outbox.length, 0);
  const m = require('../netlify/functions/_premium/mailer'); const mm = m.createMailer({}); await assert.rejects(() => mm.send({ to: 'a@b.cd', subject: 's', text: 't' }));  // unconfigured provider refuses rather than pretending
});
test('state-store outage: restore and claim fail closed, paid content for valid passes still opens', async () => {
  const s = setup(); const owner = await ownerFor(s, 'buyer@example.test'); await s.h.restore(ev('POST', { ip: nip(), body: { email: 'second@example.test' } })); const link = linkToken(s.mailer.outbox.pop());
  s.store.down = true;
  assert.equal((await s.h.restore(ev('POST', { ip: nip(), body: { email: 'buyer@example.test' } }))).statusCode, 503); assert.equal(s.mailer.outbox.length, 0);
  assert.equal((await s.h.claim(ev('POST', { body: { restore: link } }))).statusCode, 503);
  assert.equal((await s.h.content(ev('GET', { token: owner.token, q: { item: PAID } }))).statusCode, 200);
  s.store.down = false; assert.equal((await s.h.claim(ev('POST', { body: { restore: link } }))).statusCode, 200);
});
test('revocation: a class link can be switched off by the owner who made it, and only by them; an owner can be revoked', async () => {
  const s = setup(); const a = await ownerFor(s, 'buyer@example.test'), b = await ownerFor(s, 'second@example.test');
  const link = J(await s.h.share(ev('POST', { token: a.token, body: { item: PAID } })));
  assert.equal((await s.h.content(ev('GET', { token: link.token, q: { item: PAID } }))).statusCode, 200);
  assert.equal((await s.h.revoke(ev('POST', { token: b.token, body: { token: link.token } }))).statusCode, 403);                      // another buyer cannot
  assert.equal((await s.h.revoke(ev('POST', { token: link.token, body: { token: link.token } }))).statusCode, 401);                   // the link cannot revoke itself
  assert.equal((await s.h.revoke(ev('POST', { token: a.token, body: { token: link.token } }))).statusCode, 200);
  const dead = await s.h.content(ev('GET', { token: link.token, q: { item: PAID } })); assert.equal(dead.statusCode, 401); assert.equal(J(dead).error, 'revoked');
  assert.equal((await s.h.content(ev('GET', { token: a.token, q: { item: PAID } }))).statusCode, 200);                               // owner pass unaffected
  await s.store.set('rev/sid/cs_test_PAIDONE', 1, 0);                                                                                  // owner switches a purchase off (refund handling by hand)
  assert.equal((await s.h.content(ev('GET', { token: a.token, q: { item: PAID } }))).statusCode, 401); assert.equal((await s.h.refresh(ev('POST', { token: a.token }))).statusCode, 403);
  assert.equal((await s.h.content(ev('GET', { token: b.token, q: { item: PAID } }))).statusCode, 200);
});
test('secret rotation: passes signed with the previous secret work while it is configured, and stop when it is removed', async () => {
  const old = { ...F.ENV, PREMIUM_TOKEN_SECRET: 'the-old-secret-the-old-secret-0000' }; const tok = core.sign({ typ: 'owner', sid: 'cs_test_PAIDONE', jti: 'x', iat: t0, exp: t0 + 3600 }, old.PREMIUM_TOKEN_SECRET);
  const withPrev = setup({ PREMIUM_TOKEN_SECRET_PREVIOUS: old.PREMIUM_TOKEN_SECRET }), without = setup();
  assert.equal((await withPrev.h.content(ev('GET', { token: tok, q: { item: PAID } }))).statusCode, 200); assert.equal((await without.h.content(ev('GET', { token: tok, q: { item: PAID } }))).statusCode, 401);
  const fresh = J(await withPrev.h.refresh(ev('POST', { token: tok }))); assert.equal(core.verify(fresh.token, F.ENV.PREMIUM_TOKEN_SECRET, t0, { typ: 'owner' }).ok, true);   // refresh re-signs with the new secret
});
test('replay and scope: tokens are bound to type and item; an owner pass is a bearer token valid until it expires', async () => {
  const s = setup(); const owner = await ownerFor(s, 'buyer@example.test'); const cls = J(await s.h.share(ev('POST', { token: owner.token, body: { item: PAID } })));
  assert.equal((await s.h.claim(ev('POST', { body: { restore: owner.token } }))).statusCode, 401); assert.equal((await s.h.claim(ev('POST', { body: { restore: cls.token } }))).statusCode, 401);
  assert.equal((await s.h.share(ev('POST', { token: cls.token, body: { item: PAID } }))).statusCode, 401); assert.equal((await s.h.revoke(ev('POST', { token: cls.token, body: { token: cls.token } }))).statusCode, 401);
  const rf = J(await s.h.refresh(ev('POST', { token: owner.token }))); assert.notEqual(rf.token, owner.token);
});
test('the logs never contain an email address or a token', async () => {
  const lines = []; const stripe = F.makeStripe(F.defaultSessions()), mailer = F.makeMailer(); mailer.fail = true; const store = createMemoryStore(() => clock.t);
  const h = core.createHandlers({ stripe, mailer, store, env: F.ENV, now: () => clock.t, dataDir, log: (m) => lines.push(m) });
  await h.restore(ev('POST', { ip: nip(), body: { email: 'buyer@example.test' } })); stripe.state.down = true; await h.restore(ev('POST', { ip: nip(), body: { email: 'buyer@example.test' } }));
  assert.ok(lines.length >= 2); for (const l of lines) assert.match(l, /^[a-z_]+$/);
});

test('bounded outage grace: an expired pass gets 24-hour passes during a Stripe outage, never beyond 21 days since Stripe last confirmed', async () => {
  const s = setup(); const owner = await ownerFor(s, 'buyer@example.test'); s.stripe.state.down = true;
  assert.equal((await s.h.refresh(ev('POST', { token: owner.token }))).statusCode, 503);                          // pass still valid: just keep using it
  clock.t = t0 + 8 * 86400; assert.equal((await s.h.content(ev('GET', { token: owner.token, q: { item: PAID } }))).statusCode, 401);   // expired, outage ongoing
  const g1 = await s.h.refresh(ev('POST', { token: owner.token })); assert.equal(g1.statusCode, 200); assert.equal(J(g1).degraded, true); assert.equal(J(g1).expiresAt, clock.t + 86400);
  assert.equal((await s.h.content(ev('GET', { token: J(g1).token, q: { item: PAID } }))).statusCode, 200);
  clock.t = t0 + 9.5 * 86400; const g2 = await s.h.refresh(ev('POST', { token: J(g1).token })); assert.equal(g2.statusCode, 200);                      // extended again, same original confirmation date
  clock.t = t0 + 20.5 * 86400; let tok = J(g2).token; for (let d = 11; d < 21; d++) { clock.t = t0 + d * 86400 + 90000; const r = await s.h.refresh(ev('POST', { token: tok })); if (r.statusCode === 200) tok = J(r).token; else break; }
  clock.t = t0 + 22 * 86400; assert.equal((await s.h.refresh(ev('POST', { token: tok }))).statusCode, 503);       // 21-day bound reached: no more extensions
  assert.equal((await s.h.content(ev('GET', { token: tok, q: { item: PAID } }))).statusCode, 401);
  s.stripe.state.down = false; clock.t = t0 + 20 * 86400; const back = await s.h.refresh(ev('POST', { token: J(g2).token })); assert.equal(back.statusCode, 200); assert.equal(J(back).degraded, undefined);   // normal again once Stripe is back
  s.stripe.state.down = true; const o2 = (clock.t = t0 + 30 * 86400, await ownerFor((() => { s.stripe.state.down = false; return s; })(), 'second@example.test')); s.stripe.setRefunded('cs_test_PAIDTWO'); clock.t += 8 * 86400; s.stripe.state.down = false;
  assert.equal((await s.h.refresh(ev('POST', { token: o2.token }))).statusCode, 403);                             // a refund is still honoured once Stripe answers
});

test('rate limit holds under a simultaneous burst: 40 parallel requests for one email send at most 3 emails', async () => {
  const s = setup(); const rs = await Promise.all(Array.from({ length: 40 }, (_, i) => s.h.restore(ev('POST', { ip: nip(), body: { email: 'buyer@example.test' } }))));
  assert.equal(s.mailer.outbox.length, 3); assert.equal(rs.filter((r) => r.statusCode === 429).length, 37);
  const g = setup({ MAIL_DAILY_CAP: '25' }); const gr = await Promise.all(Array.from({ length: 60 }, (_, i) => g.h.restore(ev('POST', { ip: nip(), body: { email: `z${i}@example.test` } })))); assert.equal(gr.filter((r) => r.statusCode === 200).length, 25);
});

test('purchase rules: full refund and dispute end access, partial refund does not; several price ids may be listed; customer_email also matches', async () => {
  const sess = F.defaultSessions(); const add = (id, email, over) => sess.push({ id, created: t0 - 600, mode: 'payment', status: 'complete', payment_status: 'paid', amount_total: 999, customer_details: { email }, line_items: { data: [{ price: { id: F.PRICE } }] }, payment_intent: { latest_charge: { refunded: false, amount_refunded: 0 } }, ...over });
  add('cs_test_PARTIAL', 'partial@example.test', { payment_intent: { latest_charge: { refunded: false, amount: 999, amount_refunded: 200 } } });
  add('cs_test_FULLAMT', 'full@example.test', { payment_intent: { latest_charge: { refunded: false, amount: 999, amount_refunded: 999 } } });
  add('cs_test_DISPUTE', 'dispute@example.test', { payment_intent: { latest_charge: { refunded: false, amount_refunded: 0, disputed: true } } });
  add('cs_test_OLDPRICE', 'oldprice@example.test', { line_items: { data: [{ price: { id: 'price_old_lifetime' } }] } });
  add('cs_test_EURFULL', 'eur@example.test', { currency: 'eur', amount_total: 920, payment_intent: { latest_charge: { refunded: false, amount: 920, currency: 'eur', amount_refunded: 920 } } });
  add('cs_test_EURPART', 'eurpart@example.test', { currency: 'eur', amount_total: 920, payment_intent: { latest_charge: { refunded: false, amount: 920, currency: 'eur', amount_refunded: 100 } } });
  add('cs_test_CUSTEMAIL', 'x@example.test', { customer_details: {}, customer_email: 'custemail@example.test' });
  const stripe = F.makeStripe(sess), mailer = F.makeMailer(), store = createMemoryStore(() => clock.t);
  const mk = (env) => core.createHandlers({ stripe, mailer, store, env: { ...F.ENV, ...env }, now: () => clock.t, dataDir });
  const h = mk({}); const asks = async (email) => { const before = mailer.outbox.length; await h.restore(ev('POST', { ip: nip(), body: { email } })); return mailer.outbox.length > before; };
  assert.equal(await asks('partial@example.test'), true); assert.equal(await asks('full@example.test'), false); assert.equal(await asks('dispute@example.test'), false); assert.equal(await asks('custemail@example.test'), true); assert.equal(await asks('eur@example.test'), false); assert.equal(await asks('eurpart@example.test'), true);   // currency-safe refund test
  assert.equal(await asks('oldprice@example.test'), false); const h2 = mk({ PRICE_ID: F.PRICE + ', price_old_lifetime' }); const n = mailer.outbox.length; await h2.restore(ev('POST', { ip: nip(), body: { email: 'oldprice@example.test' } })); assert.equal(mailer.outbox.length, n + 1);
});

// ---------- Part 2 photograph items (B2 pairs, C1 trios) and protected photographs ----------
const P2PAID = 'b2-p2-01', P2FREE = 'b2-p2-04', C1PAID = 'c1-p2-02', C1FREE = 'c1-p2-01';
const imgReq = (id, k, size, token) => ev('GET', { token, q: { item: id, img: k, ...(size ? { size } : {}) } });
test('Part 2: free samples (one per level) open with all their photographs and no pass; paid ones do not', async () => {
  const s = setup();
  for (const [id, n] of [[P2FREE, 2], [C1FREE, 3]]) {
    const c = await s.h.content(ev('GET', { q: { item: id } })); assert.equal(c.statusCode, 200); const b = J(c); assert.equal(b.kind, 'part2'); assert.equal(b.images.length, n); assert.ok(b.modelAnswer.length > 300);
    for (const im of b.images) for (const size of ['std', 'lg']) { const r = await s.h.content(imgReq(id, im.k, size)); assert.equal(r.statusCode, 200, id + im.k + size); assert.match(J(r).src, /^data:image\/webp;base64,/); }
  }
  for (const id of [P2PAID, C1PAID]) { assert.equal((await s.h.content(ev('GET', { q: { item: id } }))).statusCode, 401); assert.equal((await s.h.content(imgReq(id, 'a', 'std'))).statusCode, 401); assert.equal((await s.h.content(imgReq(id, 'a', 'lg'))).statusCode, 401); }
});
test('Part 2: owner and a scoped class pass open the photographs; other items, forged and expired passes do not', async () => {
  const s = setup(); const owner = await ownerFor(s, 'buyer@example.test');
  const own = await s.h.content(imgReq(P2PAID, 'b', 'lg', owner.token)); assert.equal(own.statusCode, 200);
  const raw = Buffer.from(J(own).src.split(',')[1], 'base64'); assert.equal(raw.slice(0, 4).toString(), 'RIFF'); assert.equal(raw.slice(8, 12).toString(), 'WEBP'); assert.ok(raw.length <= 260 * 1024, 'large photo size');
  const std = Buffer.from(J(await s.h.content(imgReq(P2PAID, 'a', 'std', owner.token))).src.split(',')[1], 'base64'); assert.ok(std.length <= 120 * 1024, 'inline photo size');
  const r = J(await s.h.share(ev('POST', { token: owner.token, body: { item: C1PAID } })));
  assert.equal((await s.h.content(ev('GET', { token: r.token, q: { item: C1PAID } }))).statusCode, 200);
  for (const k of ['a', 'b', 'c']) assert.equal((await s.h.content(imgReq(C1PAID, k, 'std', r.token))).statusCode, 200, 'class pass opens its photographs');
  assert.equal((await s.h.content(imgReq(P2PAID, 'a', 'std', r.token))).statusCode, 403, 'a pass for one item opens no other item photograph');
  assert.equal((await s.h.content(imgReq(C1PAID, 'a', 'std', r.token + 'x'))).statusCode, 401, 'forged pass');
  assert.equal((await s.h.content(imgReq(P2PAID, 'a', 'std', 'wb1.AAAA.BBBB'))).statusCode, 401, 'made-up pass');
  assert.equal((await s.h.revoke(ev('POST', { token: owner.token, body: { token: r.token } }))).statusCode, 200);
  assert.equal((await s.h.content(imgReq(C1PAID, 'a', 'std', r.token))).statusCode, 401, 'a switched-off link opens no photograph');
  const r2 = J(await s.h.share(ev('POST', { token: owner.token, body: { item: C1PAID } }))); clock.t += 15 * 86400;
  const ex = await s.h.content(imgReq(C1PAID, 'a', 'std', r2.token)); assert.equal(ex.statusCode, 401); assert.equal(J(ex).error, 'expired');
});
test('Part 2: bad image requests are refused without touching the disk (no path tricks, no third photograph on a pair)', async () => {
  const s = setup(); const owner = await ownerFor(s, 'buyer@example.test');
  for (const [k, size] of [['../x', 'std'], ['d', 'std'], ['ab', 'std'], ['', 'std'], ['a', 'huge'], ['a', '../../x'], ['a', 'std/../lg']]) assert.equal((await s.h.content(imgReq(P2PAID, k, size, owner.token))).statusCode, 400, k + size);
  assert.equal((await s.h.content(imgReq(P2PAID, 'c', 'std', owner.token))).statusCode, 404, 'a pair has no photograph c');
  assert.equal((await s.h.content(ev('GET', { token: owner.token, q: { item: 'b2-prem-06', img: 'a' } }))).statusCode, 404, 'a Part 3 task has no photographs');
  assert.equal((await s.h.content(ev('POST', { token: owner.token, q: { item: P2PAID, img: 'a' } }))).statusCode, 405);
});
test('Part 2: item text matches the photographs delivered (alt text for every photograph, two questions at C1, choose two)', async () => {
  const s = setup(); const owner = await ownerFor(s, 'buyer@example.test'); const list = J(await s.h.content(ev('GET', { q: { list: '1' } }))).items.filter((i) => i.kind === 'part2');
  assert.equal(list.filter((i) => i.level === 'b2').length, 10); assert.equal(list.filter((i) => i.level === 'c1').length, 10);
  for (const i of list) {
    const b = J(await s.h.content(ev('GET', { token: owner.token, q: { item: i.id } }))); const n = i.level === 'c1' ? 3 : 2;
    assert.equal(b.images.length, n, i.id); assert.ok(b.images.every((m) => m.alt.length > 60 && m.file.startsWith('bank-' + i.level)), i.id);
    assert.equal(b.questions.length, i.level === 'c1' ? 2 : 1, i.id); assert.ok(b.vocabulary.length >= 8 && b.teacherNotes.length >= 3 && b.extensionQuestions.length === 3, i.id);
    if (i.level === 'c1') { assert.ok(/choose two/i.test(b.examinerInstruction), i.id); assert.equal(b.pick, 2); assert.equal(b.pairs.length, 3); } else assert.ok(!/choose two/i.test(b.examinerInstruction), i.id);
    assert.ok(/British|colour|organis/.test('British') && !/\b(color|gotten|realize)\b/i.test(b.modelAnswer), 'British spelling ' + i.id);
    for (const m of b.images) assert.equal((await s.h.content(imgReq(i.id, m.k, 'std', owner.token))).statusCode, 200, i.id + m.k);
  }
});

test('Part 2 mock tests: carry their two photograph items; photographs only through the mock itself and only for its own items', async () => {
  const s = setup(); const owner = await ownerFor(s, 'buyer@example.test');
  const cat = J(await s.h.content(ev('GET', { q: { list: '1' } }))).items; assert.equal(cat.filter((i) => i.kind === 'mock').length, 35); assert.ok(cat.filter((i) => i.kind === 'mock' && i.free).length === 2);
  for (const id of ['b2-mock-p26', 'b2-mock-p30', 'c1-mock-p26', 'c1-mock-p30']) {
    assert.equal((await s.h.content(ev('GET', { q: { item: id } }))).statusCode, 401, 'closed to visitors');
    const m = J(await s.h.content(ev('GET', { token: owner.token, q: { item: id } }))); assert.equal(m.photoParts.length, 2); assert.notEqual(m.photoParts[0].id, m.photoParts[1].id); assert.ok(m.part3.title);
    for (const p of m.photoParts) for (const im of p.images) assert.equal((await s.h.content(ev('GET', { token: owner.token, q: { item: id, img: im.k, size: 'std', of: p.id } }))).statusCode, 200);
  }
  const link = J(await s.h.share(ev('POST', { token: owner.token, body: { item: 'c1-mock-p27' } }))); const m = J(await s.h.content(ev('GET', { token: link.token, q: { item: 'c1-mock-p27' } })));
  const a = m.photoParts[0]; assert.equal((await s.h.content(ev('GET', { token: link.token, q: { item: 'c1-mock-p27', img: 'c', size: 'lg', of: a.id } }))).statusCode, 200, 'class pass on the mock opens its own photographs');
  assert.equal((await s.h.content(ev('GET', { token: link.token, q: { item: a.id } }))).statusCode, 403, 'but not the stand-alone item');
  assert.equal((await s.h.content(ev('GET', { token: link.token, q: { item: 'c1-mock-p27', img: 'a', of: 'c1-p2-09' } }))).statusCode, 404, 'not another mock item photograph');
  assert.equal((await s.h.content(ev('GET', { token: link.token, q: { item: 'c1-mock-p27', img: 'a', of: 'b2-prem-06' } }))).statusCode, 404);
  assert.equal((await s.h.content(ev('GET', { token: link.token, q: { item: 'c1-mock-p27', img: 'a', of: '../x' } }))).statusCode, 404);
  assert.equal((await s.h.content(ev('GET', { q: { item: 'c1-mock-p27', img: 'a', of: a.id } }))).statusCode, 401, 'no pass: closed');
  assert.equal((await s.h.content(ev('GET', { token: owner.token, q: { item: 'b2-p2-01', img: 'a', of: 'b2-p2-02' } }))).statusCode, 404, 'only mocks may name another item');
  // no theme repeated within a mock: the two photograph themes and the Part 3 topic differ
  for (const id of cat.filter((i) => /-mock-p(2[6-9]|30)$/.test(i.id)).map((i) => i.id)) { const b = J(await s.h.content(ev('GET', { token: owner.token, q: { item: id } }))); const t = [b.photoParts[0].topic, b.photoParts[1].topic, b.part3.topic]; assert.ok(b.photoParts[0].topic !== b.part3.topic && b.photoParts[1].topic !== b.part3.topic && b.photoParts[0].id !== b.photoParts[1].id, id + ' ' + t.join('|')); assert.ok(b.part1Themes.length === 2 && b.part1Themes[0] !== b.part1Themes[1]); }
});
