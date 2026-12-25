'use strict';
// Mocked payment records and mailer for the Premium access tests. NOTHING here talks to Stripe or sends email.
const PRICE = 'price_test_lifetime';
const ENV = { PREMIUM_TOKEN_SECRET: 'test-secret-do-not-use-in-production-0123456789', PREMIUM_CONTENT_KEY: Buffer.alloc(32, 7).toString('base64'), PRICE_ID: PRICE, SITE_URL: 'http://127.0.0.1' };
const T0 = 1800000000;
function sess(id, email, over = {}) {
  return { id, created: T0 - 600, mode: 'payment', status: 'complete', payment_status: 'paid', customer_details: { email }, line_items: { data: [{ price: { id: PRICE } }] },
    payment_intent: { latest_charge: { refunded: false, amount_refunded: 0 } }, ...over };
}
function defaultSessions() {
  const list = [];
  for (let i = 0; i < 230; i++) list.push(sess('cs_test_FILLER' + i, `other${i}@example.test`));      // 230 other buyers: forces paging
  list.splice(40, 0, sess('cs_test_PAIDONE', 'Buyer@Example.test'));                                   // mixed case on purpose
  list.splice(150, 0, sess('cs_test_PAIDTWO', 'second@example.test'));
  list.splice(160, 0, sess('cs_test_REFUNDED', 'refunded@example.test', { payment_intent: { latest_charge: { refunded: true, amount_refunded: 999 } } }));
  list.splice(170, 0, sess('cs_test_UNPAID', 'unpaid@example.test', { payment_status: 'unpaid' }));
  list.splice(180, 0, sess('cs_test_WRONGPRICE', 'wrong@example.test', { line_items: { data: [{ price: { id: 'price_other_product' } }] } }));
  list.splice(200, 0, sess('cs_test_SUBSCRIPTION', 'sub@example.test', { mode: 'subscription' }));
  list.splice(210, 0, sess('cs_test_OLDPAID', 'old@example.test', { created: T0 - 40 * 86400 }));
  return list;
}
function makeStripe(sessions) {
  const calls = []; const state = { down: false }; const byId = new Map(sessions.map((s) => [s.id, s]));
  return { calls, state, setRefunded(id) { const s = byId.get(id); s.payment_intent = { latest_charge: { refunded: true, amount_refunded: 999 } }; },
    checkout: { sessions: {
      async retrieve(id) { calls.push('retrieve'); if (state.down) throw new Error('connect ETIMEDOUT'); const s = byId.get(id); if (!s) throw Object.assign(new Error('No such session'), { code: 'resource_missing' }); return s; },
      async list(p) { calls.push('list'); if (state.down) throw new Error('connect ETIMEDOUT'); const all = sessions.filter((s) => !p.status || s.status === p.status); let i = 0; if (p.starting_after) i = all.findIndex((s) => s.id === p.starting_after) + 1;
        const data = all.slice(i, i + (p.limit || 10)); return { data, has_more: i + data.length < all.length }; } } } };
}
function makeMailer() { const outbox = []; const o = { outbox, fail: false, configured: true, async send(m) { if (o.fail) throw new Error('smtp down'); outbox.push(m); return { sent: true }; } }; return o; }
module.exports = { T0, PRICE, ENV, defaultSessions, makeStripe, makeMailer };
