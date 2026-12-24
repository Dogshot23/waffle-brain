'use strict';
// Email template + Resend mailer, tested with a MOCK fetch. No network, no account, nothing is sent.
const test = require('node:test'), assert = require('node:assert/strict');
const { restoreEmail } = require('../netlify/functions/_premium/email'); const { createMailer } = require('../netlify/functions/_premium/mailer');
const LINK = 'https://wafflebrain.com/premium/#r=wb1.abc_DEF-123.sig_456';
test('the email has matching plain-text and HTML versions with the link, expiry and one-use wording', () => {
  const m = restoreEmail({ link: LINK, minutes: 30 }); for (const body of [m.text, m.html]) { assert.ok(body.includes(LINK.replace(/&/g, '&amp;')) || body.includes(LINK)); assert.match(body, /30 minutes/); assert.match(body, /once/i); assert.match(body, /do not pay again|not pay again/i); assert.match(body, /ignore/i); }
  assert.match(m.html, /#0E2347/); assert.match(m.html, /#FFF6DD/); assert.match(m.html, /#F5B531/); assert.match(m.html, /lang="en"/); assert.ok(m.text.length < 1500);
});
test('no images, scripts, tracking pixels, outside stylesheets or forms in the HTML; every link is https', () => {
  const h = restoreEmail({ link: LINK }).html; assert.ok(!/<img|<script|<link |<form|<iframe|@import|url\(/i.test(h));
  for (const u of h.match(/https?:\/\/[^"'<\s]+/g)) assert.match(u, /^https:\/\/wafflebrain\.com/);
});
test('the link is escaped, so nothing in it can break out of the HTML', () => { const h = restoreEmail({ link: 'https://wafflebrain.com/premium/#r=a"><script>x</script>' }).html; assert.ok(!/<script>x/.test(h)); assert.match(h, /&quot;&gt;&lt;script&gt;/); });
test('the mailer refuses when not configured (never pretends to send)', async () => { const m = createMailer({}); assert.equal(m.configured, false); await assert.rejects(() => m.send({ to: 'a@b.cd', subject: 's', text: 't' }), /mail_not_configured/); assert.equal(createMailer({ RESEND_API_KEY: 'x' }).configured, false); });
test('the Resend request: right address, method, bearer key, JSON body, idempotency key, optional reply-to', async () => {
  let seen; const f = async (url, o) => { seen = { url, o }; return { ok: true, status: 200 }; };
  const m = createMailer({ RESEND_API_KEY: 're_test_KEY', MAIL_FROM: 'WaffleBrain <access@mail.example.test>', MAIL_REPLY_TO: 'help@example.test' }, f); const e = restoreEmail({ link: LINK });
  assert.deepEqual(await m.send({ to: 'buyer@example.test', subject: e.subject, text: e.text, html: e.html, idempotencyKey: 'restore-abc' }), { sent: true });
  assert.equal(seen.url, 'https://api.resend.com/emails'); assert.equal(seen.o.method, 'POST'); assert.equal(seen.o.headers.Authorization, 'Bearer re_test_KEY'); assert.equal(seen.o.headers['Idempotency-Key'], 'restore-abc');
  const b = JSON.parse(seen.o.body); assert.deepEqual(b.to, ['buyer@example.test']); assert.equal(b.from, 'WaffleBrain <access@mail.example.test>'); assert.equal(b.reply_to, 'help@example.test'); assert.ok(b.text && b.html && b.subject);
});
test('failures throw short codes: quota (429), setup (401/403), outage (500), timeout; the key never appears in the error', async () => {
  for (const status of [429, 401, 403, 422, 500]) { const m = createMailer({ RESEND_API_KEY: 're_test_SECRETKEY', MAIL_FROM: 'a@b.cd' }, async () => ({ ok: false, status })); await assert.rejects(() => m.send({ to: 'x@y.zz', subject: 's', text: 't' }), (e) => e.message === 'mail_failed_' + status && !/SECRETKEY/.test(e.message)); }
  const slow = createMailer({ RESEND_API_KEY: 'k', MAIL_FROM: 'a@b.cd' }, (u, o) => new Promise((_, rej) => o.signal.addEventListener('abort', () => rej(new Error('aborted'))))); const t0 = Date.now(); await assert.rejects(() => slow.send({ to: 'x@y.zz', subject: 's', text: 't' }), /aborted/); assert.ok(Date.now() - t0 < 9500);
});
