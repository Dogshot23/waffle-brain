// Offline test of netlify/functions/create-checkout.js (no network, no Stripe account).
// Run: node tests/checkout-metadata.js   -> exits non-zero on failure.
const Module = require('module');
const path = require('path');
let lastArgs = null;
const realLoad = Module._load;
Module._load = function (request, ...rest) {
  if (request === 'stripe') {
    return () => ({ checkout: { sessions: { create: async (args) => { lastArgs = args; return { id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1' }; } } } });
  }
  return realLoad.call(this, request, ...rest);
};
process.env.STRIPE_SECRET_KEY = 'sk_test_fake_for_unit_test';
process.env.PRICE_ID = 'price_fake';
const { handler } = require(path.join(__dirname, '..', 'netlify', 'functions', 'create-checkout.js'));

let failed = 0;
const check = (name, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) failed++; };
(async () => {
  const post = (body) => handler({ httpMethod: 'POST', body });
  let r = await post('{}');
  check('no source: 200 + url, no metadata', r.statusCode === 200 && !('metadata' in lastArgs));
  r = await post(JSON.stringify({ source: 'cambridge' }));
  check('source=cambridge: metadata.source = cambridge', r.statusCode === 200 && lastArgs.metadata && lastArgs.metadata.source === 'cambridge');
  r = await post(JSON.stringify({ source: 'evil<script>' }));
  check('unknown source ignored', r.statusCode === 200 && !('metadata' in lastArgs));
  r = await post(JSON.stringify({ source: { $ne: 1 }, metadata: { x: 1 } }));
  check('object source / client metadata ignored', r.statusCode === 200 && !('metadata' in lastArgs));
  r = await post('not json');
  check('invalid JSON body still works', r.statusCode === 200 && !('metadata' in lastArgs));
  r = await handler({ httpMethod: 'POST' });
  check('missing body still works', r.statusCode === 200);
  r = await handler({ httpMethod: 'GET' });
  check('GET still 405', r.statusCode === 405);
  check('mode/price/urls unchanged', lastArgs && lastArgs.mode === 'payment' && lastArgs.line_items[0].price === 'price_fake' && lastArgs.success_url.startsWith('https://wafflebrain.com/?session_id='));
  process.exit(failed ? 1 : 0);
})();
