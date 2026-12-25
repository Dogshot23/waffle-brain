'use strict';
// Release guard for the WHOLE repository (every tracked file, not just the shipped Premium code).
// Nothing review-only, secret, synthetic or switchable may be committed or reach production.
//   node --test tests/premium_release_guard.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), cp = require('child_process');
const root = path.join(__dirname, '..');
const tracked = cp.execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);
const isText = (f) => /\.(js|mjs|cjs|json|html|css|md|txt|toml|py|yml|yaml|xml|webmanifest)$/i.test(f) && !/package-lock\.json$/.test(f);
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

test('no review-only helper, review secrets or preview switch is tracked', () => {
  const bad = tracked.filter((f) => /review-tools|review_secrets|preview_secrets|\.netlify\/|(^|\/)\.env($|\.)(?!example)|\.pem$|\.key$/i.test(f));
  assert.deepEqual(bad, []);
  const me = path.basename(__filename);
  for (const f of tracked.filter((x) => isText(x) && !x.endsWith(me))) assert.ok(!/\breview-tools|\bREVIEW ONLY|review_secrets/.test(read(f)), `${f} mentions a review-only file`);
});
test('no secret-like text anywhere in the repository', () => {
  const pats = [/\b[sr]k_(live|test)_[A-Za-z0-9]{16,}/, /\bwhsec_[A-Za-z0-9]{10,}/, /\bre_[A-Za-z0-9]{20,}/, /\bcs_(live|test)_[A-Za-z0-9]{40,}/, /PREMIUM_(CONTENT_KEY|TOKEN_SECRET)\s*[:=]\s*['"]?[A-Za-z0-9+\/_=-]{24,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/];
  const hits = []; for (const f of tracked.filter(isText)) { const t = read(f); for (const p of pats) { if (/PREMIUM_/.test(p.source) && /^tests\//.test(f)) continue; /* test fixtures use made-up values */ const m = p.exec(t); if (m) hits.push([f, p.source.slice(0, 24)]); } }
  assert.deepEqual(hits, []);
});
test('only real encrypted content may be committed, never synthetic or plain-text content', () => {
  const dataFiles = tracked.filter((f) => f.startsWith('netlify/functions/_premium/data/'));
  for (const f of dataFiles) assert.ok(/\.enc$|MANIFEST\.json$/.test(f), 'unexpected file in the data folder: ' + f);
  const man = dataFiles.find((f) => f.endsWith('MANIFEST.json')); if (man) assert.equal(JSON.parse(read(man)).synthetic, false);
  assert.ok(!tracked.some((f) => /part3-premium\.json$|mock-packs\.json$/.test(f)), 'the plain content packs must stay outside the repository');
});
test('no test switch, hook or alternative auth path exists in any shipped function', () => {
  const fdir = tracked.filter((f) => f.startsWith('netlify/functions/') && /\.(js|mjs)$/.test(f));
  for (const f of fdir) assert.ok(!/NODE_ENV\s*[!=]==?\s*['"](test|development)|process\.env\.(DEBUG|TEST|REVIEW|PREVIEW|BYPASS|SKIP)[A-Z_]*|x-test|x-review|allowAll|bypass/i.test(read(f).replace(/\/\/.*$/gm, '')), `${f}: test/bypass switch`);
  assert.ok(!tracked.some((f) => /premium-test|testhook/i.test(f)));
});
test('the legacy browser flag and the review helper cannot grant server-side access: premium-content needs a signed pass', () => {
  const core = read('netlify/functions/_premium/core.js');
  assert.ok(/verify\(/.test(core) && /authorization/i.test(core), 'content is released only after a signature check');
  assert.ok(!/waffle_pro_unlocked|wb_premium_pass/.test(core), 'server code never reads browser storage names');
});
test('the review preview build adds files only outside the repository', () => {
  const b = path.join(root, '..', '32_review_preview', 'build.py'); if (!fs.existsSync(b)) return;   // present only on the owner's machine
  const t = fs.readFileSync(b, 'utf8'); assert.ok(/git['"],\s*'status'/.test(t.replace(/\s+/g, ' ')) || /git status|'status','--porcelain'/.test(t), 'build refuses to run from an uncommitted tree');
});
