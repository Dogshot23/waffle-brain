'use strict';
// Premium access tests with MOCKED Stripe records and a MOCKED mailer. Run: node --test tests/premium_access.test.js
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const core = require('../netlify/functions/_premium/core');
const F = require('./premium_fixtures');
const PACK = process.env.PACK_DIR || path.join(__dirname, '..', '..', '23_premium_rc');
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-premium-'));
cp.execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'build-premium-data.js'), PACK, dataDir], { env: { ...process.env, PREMIUM_CONTENT_KEY: F.ENV.PREMIUM_CONTENT_KEY } });
let t0 = 1800000000; const clock = { t: t0 };
function setup() { const stripe = F.makeStripe(F.defaultSessions()), mailer = F.makeMailer(); const h = core.createHandlers({ stripe, mailer, env: F.ENV, now: () => clock.t, dataDir }); return { stripe, mailer, h }; }
const ev = (method, o = {}) => ({ httpMethod: method, headers: o.token ? { authorization: 'Bearer ' + o.token } : {}, queryStringParameters: o.q || {}, body: o.body ? JSON.stringify(o.body) : '' });
const J = (r) => JSON.parse(r.body);
const linkToken = (m) => /#r=(\S+)/.exec(m.text)[1];
async function ownerFor(s, email) { await s.h.restore(ev('POST', { body: { email } })); const m = s.mailer.outbox.pop(); const r = await s.h.claim(ev('POST', { body: { restore: linkToken(m) } })); return J(r); }
const PAID = 'b2-prem-06', FREE = 'b2-prem-05';
test.beforeEach(() => { clock.t = t0; });

test('legitimate: purchase email -> link -> owner pass -> paid content opens', async () => {
  const s = setup(); const r = await s.h.restore(ev('POST', { body: { email: 'buyer@example.test' } })); assert.equal(r.statusCode, 200);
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
  const s = setup(); for (const e of ['refunded', 'unpaid', 'wrong', 'sub', 'nobody']) await s.h.restore(ev('POST', { body: { email: e + '@example.test' } })); assert.equal(s.mailer.outbox.length, 0);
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
  const s = setup(); for (const id of ['b2-prem-05', 'c1-prem-05', 'b2-mock-p01', 'c1-mock-p01']) assert.equal((await s.h.content(ev('GET', { q: { item: id } }))).statusCode, 200, id);
  const list = J(await s.h.content(ev('GET', { q: { list: '1' } }))).items; assert.equal(list.length, 50); assert.equal(list.filter((i) => i.free).length, 4);
  assert.ok(list.every((i) => !('question' in i) && !('options' in i)), 'the list holds titles only');
  let closed = 0; for (const i of list.filter((x) => !x.free)) { assert.equal((await s.h.content(ev('GET', { q: { item: i.id } }))).statusCode, 401); closed++; } assert.equal(closed, 46);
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
  const files = fs.readdirSync(dataDir); assert.equal(files.length, 51);
  for (const f of files) { const raw = fs.readFileSync(path.join(dataDir, f)).toString('latin1'); for (const p of phrases) assert.ok(!raw.includes(p), f + ' leaks plain text'); }
  assert.throws(() => core.decryptJson(fs.readFileSync(path.join(dataDir, 'b2-prem-06.enc')), Buffer.alloc(32, 9)));
  const root = path.join(__dirname, '..'); const hits = []; (function walk(d) { for (const n of fs.readdirSync(d)) { if (['.git', 'node_modules'].includes(n)) continue; const p = path.join(d, n); const st = fs.statSync(p); if (st.isDirectory()) walk(p); else if (st.size < 3e6 && !/\.(webp|png|jpg|ico|woff2?|pdf)$/.test(n)) { const txt = fs.readFileSync(p, 'latin1'); for (const ph of phrases.slice(0, 60)) if (txt.includes(ph)) hits.push([p, ph]); } } })(root);
  assert.deepEqual(hits.filter(([p]) => !p.includes(path.join('tests', 'premium_access.test.js'))), [], 'paid text found in a repository file');
});
test('missing server secret fails closed', async () => { const h = core.createHandlers({ stripe: null, mailer: F.makeMailer(), env: { ...F.ENV, PREMIUM_TOKEN_SECRET: '' }, dataDir }); assert.equal((await h.content(ev('GET', { q: { item: FREE } }))).statusCode, 500); });
