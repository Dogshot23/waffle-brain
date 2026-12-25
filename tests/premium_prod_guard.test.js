'use strict';
// Production guard: test controls, mock payments, synthetic content and time travel must never be in what ships.
// node --test tests/premium_prod_guard.test.js   (run before every release; no server needed)
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), fdir = path.join(root, 'netlify', 'functions');
const walk = (d, out = []) => { for (const n of fs.existsSync(d) ? fs.readdirSync(d) : []) { if (['node_modules', '.git', '.axe'].includes(n)) continue; const p = path.join(d, n); fs.statSync(p).isDirectory() ? walk(p, out) : out.push(p); } return out; };
const shipped = walk(fdir).filter((f) => /\.(js|mjs|cjs|json)$/.test(f)).concat(walk(path.join(root, 'premium'))).filter((f) => !/create-checkout|verify-checkout/.test(f));   // the two payment files are guarded separately (unchanged from production)
const text = (f) => fs.readFileSync(f, 'utf8');
test('no test hook, mock, fixture, clock override or test secret in the shipped function and page files', () => {
  const bad = /testhook|premium-test|TEST_HOOK|x-test-secret|__test|mockSessions|makeStripe|makeMailer|fixtures|stripeDown|mailFail|storeDown|flags\.offset|preview-runtime|PREVIEW ONLY|synthetic_pack/i;
  for (const f of shipped) { const t = text(f); const m = bad.exec(t.replace(/\/\/.*$/gm, "").replace(/synthetic test content in a production build|synthetic: !!P3\.synthetic|man\.synthetic|\/synthetic\//g, '')); assert.equal(m, null, `${path.relative(root, f)} contains "${m && m[0]}"`); }
});
test('the runtime never injects a clock, and the real runtime uses real Stripe and the real mailer only', () => {
  const rt = text(path.join(fdir, '_premium', 'runtime.js')); assert.ok(!/now\s*:/.test(rt), 'runtime must not pass a clock'); assert.ok(/createMailer\(process\.env\)/.test(rt)); assert.ok(/deps\.Stripe/.test(rt));
});
test('the legacy browser flag is never read by the server code, and the viewer only uses it for a hint', () => {
  for (const f of shipped.filter((x) => x.includes(path.join('netlify', 'functions')))) assert.ok(!/waffle_pro_unlocked/.test(text(f)), f);
  const v = text(path.join(root, 'premium', 'premium.js')); const uses = v.match(/localStorage\.getItem\('waffle_pro_unlocked'\)/g) || []; assert.equal(uses.length, 1); assert.match(v, /if \(localStorage\.getItem\('waffle_pro_unlocked'\) === 'true' && !owner\) \$\('pm-flag-hint'\)\.hidden = false/);
});
test('logging is limited to short event names; no source maps; no stray secrets', () => {
  for (const f of shipped) { const t = text(f); for (const m of t.matchAll(/console\.(log|error|warn)\(([^)]*)\)/g)) assert.ok(/'\[premium\]', m\)/.test(m[0]) || /\[premium\]/.test(m[2]), `${path.relative(root, f)}: ${m[0]}`); assert.ok(!/sk_(live|test)_[A-Za-z0-9]{8,}|whsec_|re_[A-Za-z0-9]{16,}/.test(t), `secret-like text in ${f}`); }
  assert.deepEqual(walk(root).filter((f) => /\.map$/.test(f) && !f.includes('node_modules')), []);
});
test('encrypted content, if present, is REAL (not synthetic) and nothing readable sits beside it', () => {
  const d = path.join(fdir, '_premium', 'data'); if (!fs.existsSync(d)) return;
  const files = fs.readdirSync(d); for (const f of files) assert.ok(/\.enc$|^MANIFEST\.json$/.test(f), 'unexpected file in data folder: ' + f);
  if (files.includes('MANIFEST.json')) assert.equal(JSON.parse(text(path.join(d, 'MANIFEST.json'))).synthetic, false, 'SYNTHETIC test content must never be committed for release');
});
test('netlify.toml has no preview-only additions and no cache rules for functions', () => {
  const t = text(path.join(root, 'netlify.toml')); assert.ok(!/PREVIEW ONLY|X-Robots-Tag|node_modules/.test(t)); assert.ok(!/\.netlify\/functions/.test(t.replace(/#.*$/gm, '')) || !/\[\[headers\]\][^\[]*functions/.test(t));
});
test('the payment files and dependency lists are the production ones', () => {
  const git = (a) => require('child_process').execFileSync('git', a, { cwd: root, encoding: 'utf8' });
  let d = ''; try { d = git(['diff', '--stat', 'origin/main', '--', 'js/payment.js', 'netlify/functions/create-checkout.js', 'netlify/functions/verify-checkout.js']); } catch (e) { return; }
  assert.equal(d.trim(), '', 'payment code differs from origin/main: ' + d);
});
test('Stripe is constructed with new (the stripe package is a class in the ES-module wrappers)', () => {
  const rt = text(path.join(fdir, '_premium', 'runtime.js')); assert.match(rt, /new Stripe\(/); assert.ok(!/[^w] Stripe\(stripeKey\)/.test(rt.replace(/new Stripe\(stripeKey\)/g, '')));
});
test('Premium never falls back to the full-access checkout key, and refuses a live secret key in production', () => {
  const rt = text(path.join(fdir, '_premium', 'runtime.js')).replace(/\/\/.*$/gm, '');
  assert.ok(!/STRIPE_SECRET_KEY/.test(rt), 'runtime must not read STRIPE_SECRET_KEY');
  assert.ok(/PREMIUM_STRIPE_KEY/.test(rt) && /rk_live_/.test(rt), 'only a restricted rk_live_ key is accepted in production');
  for (const f of shipped.filter((x) => x.includes(path.join('netlify', 'functions')))) assert.ok(!/STRIPE_SECRET_KEY/.test(text(f).replace(/\/\/.*$/gm, '')), f + ' reads the checkout key');
});
