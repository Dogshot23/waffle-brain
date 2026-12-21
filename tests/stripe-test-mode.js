// Real Stripe TEST-MODE check of create-checkout.js. Makes no payments and charges nothing:
// it only creates unpaid Checkout Sessions in a Stripe *test* account, then reads them back.
// Run (PowerShell):  $env:STRIPE_TEST_KEY="sk_test_..."; node tests/stripe-test-mode.js
// Refuses to run with anything that is not an sk_test_ key. Never prints the key.
const path = require('path');
const key = process.env.STRIPE_TEST_KEY || '';
if (!/^sk_test_/.test(key)) { console.error('Set STRIPE_TEST_KEY to a Stripe TEST secret key (starts sk_test_). Live keys are refused.'); process.exit(2); }
const Stripe = require('stripe');
const stripe = Stripe(key);
let failed = 0;
const check = (n, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + n); if (!ok) failed++; };
(async () => {
  const product = await stripe.products.create({ name: 'WaffleBrain test (release check)' });
  const price = await stripe.prices.create({ product: product.id, unit_amount: 999, currency: 'usd' });
  process.env.STRIPE_SECRET_KEY = key;
  process.env.PRICE_ID = price.id;
  const { handler } = require(path.join(__dirname, '..', 'netlify', 'functions', 'create-checkout.js'));
  const post = (body) => handler({ httpMethod: 'POST', body });
  const idOf = (r) => JSON.parse(r.body).url.match(/(cs_test_[A-Za-z0-9]+)/)[1];

  let r = await post('{}');
  check('no source: 200 with a checkout.stripe.com url', r.statusCode === 200 && /^https:\/\/checkout\.stripe\.com\//.test(JSON.parse(r.body).url));
  let s = await stripe.checkout.sessions.retrieve(idOf(r));
  check('no source: payment mode, 9.99 USD, no source metadata', s.mode === 'payment' && s.amount_total === 999 && s.currency === 'usd' && !(s.metadata && s.metadata.source));
  check('no source: status open, unpaid (nothing charged)', s.status === 'open' && s.payment_status === 'unpaid');

  r = await post(JSON.stringify({ source: 'cambridge' }));
  s = await stripe.checkout.sessions.retrieve(idOf(r));
  check('source=cambridge: metadata.source = cambridge, same price', r.statusCode === 200 && s.metadata.source === 'cambridge' && s.amount_total === 999);
  check('source=cambridge: success/cancel urls unchanged', /^https:\/\/wafflebrain\.com\/\?session_id=/.test(s.success_url) && s.cancel_url === 'https://wafflebrain.com/');

  r = await post(JSON.stringify({ source: 'evil' }));
  s = await stripe.checkout.sessions.retrieve(idOf(r));
  check('unknown source ignored (no metadata)', r.statusCode === 200 && !(s.metadata && s.metadata.source));

  r = await post('not json');
  check('malformed body still starts checkout', r.statusCode === 200);
  r = await handler({ httpMethod: 'GET' });
  check('GET refused with 405', r.statusCode === 405);

  await stripe.prices.update(price.id, { active: false });
  await stripe.products.update(product.id, { active: false });
  console.log(failed ? failed + ' FAILED' : 'ALL PASSED');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('Error:', e && e.type, e && e.code, '-', e && e.message); process.exit(1); });
