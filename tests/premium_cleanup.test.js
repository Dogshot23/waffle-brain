'use strict';
// Retention clean-up: removes only expired records; never active, never no-expiry, never other prefixes.
const test = require('node:test'), assert = require('node:assert/strict');
const { cleanup } = require('../netlify/functions/_premium/cleanup');
const fake = (rows) => { const m = new Map(Object.entries(rows)); return { m, async list({ prefix }) { return { blobs: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }; }, async getMetadata(k) { return m.has(k) ? { metadata: { exp: m.get(k) } } : null; }, async delete(k) { m.delete(k); } }; };
test('deletes expired records only', async () => {
  const NOW = 1000000;
  const b = fake({ 'rl/em/aaa/1/0': NOW - 5, 'rl/ip/bbb/1/0': NOW + 5, 'rl/day/9/0': NOW - 1, 'used/x': NOW - 100, 'used/y': NOW + 100, 'rev/jti/q': NOW - 1, 'rev/jti/live': NOW + 86400,
    'sidclaim/cs_live_abc': 0, 'other/thing': NOW - 5, 'rl/noexp': 0 });
  const r = await cleanup({ blobs: b, now: () => NOW });
  assert.deepEqual([...b.m.keys()].sort(), ['other/thing', 'rl/ip/bbb/1/0', 'rl/noexp', 'rev/jti/live', 'sidclaim/cs_live_abc', 'used/y'].sort());
  assert.equal(r.deleted, 4); assert.equal(r.errors, 0);
});
test('a record that is re-created between check and delete is kept', async () => {
  const NOW = 1000; const b = fake({ 'rl/a': NOW - 1 }); let n = 0; const gm = b.getMetadata.bind(b);
  b.getMetadata = async (k) => (++n === 2 ? { metadata: { exp: NOW + 3600 } } : gm(k));
  const r = await cleanup({ blobs: b, now: () => NOW }); assert.ok(b.m.has('rl/a')); assert.equal(r.deleted, 0);
});
test('stops at the check limit, and survives store errors', async () => {
  const rows = {}; for (let i = 0; i < 20; i++) rows['rl/k' + i] = 1;
  const r = await cleanup({ blobs: fake(rows), now: () => 100, maxChecks: 5 }); assert.equal(r.capped, true); assert.equal(r.checked, 5);
  const bad = { async list() { throw new Error('down'); } }; const r2 = await cleanup({ blobs: bad, now: () => 100 }); assert.ok(r2.errors >= 1 && r2.deleted === 0);
});
test('the scheduled function is hourly, has no personal-data access and no Stripe access', () => {
  const s = require('fs').readFileSync(require('path').join(__dirname, '..', 'netlify', 'functions', 'premium-cleanup.mjs'), 'utf8');
  assert.match(s, /schedule: '@hourly'/); assert.ok(!/stripe|Stripe|PRICE_ID|process\.env/.test(s.replace(/\/\/.*$/gm, '')));
});
