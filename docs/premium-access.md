# Premium access (local release candidate, not deployed)

See the full architecture in the owner's review folder (ACCESS_ARCHITECTURE_v2.md). Summary for developers:
- Logic: `netlify/functions/_premium/core.js`. Five thin functions `premium-*.js`. Viewer: `premium/`.
- Entitlement = a paid, un-refunded Stripe Checkout Session for PRICE_ID (read-only calls). The browser flag `waffle_pro_unlocked` proves nothing here.
- Paid content is encrypted (`scripts/build-premium-data.js`) and read only by the function. Never add plain paid content to any file in this repository.
- Never add Cache-Control header rules for `/.netlify/functions/` in netlify.toml. The functions set their own no-store headers, and sw.js ignores `/.netlify/`.
- Tests: `node --test tests/premium_access.test.js` and `python tests/premium_browser.py` (mocked Stripe and mailer).

## Round 2 additions
- `_premium/store.js`: state store for single-use links, rate limits, revocations (memory version for tests; Netlify Blobs adapter NOT yet run on real Netlify).
- Restore links are single use; restore requests are rate limited before any lookup; Stripe, email and store outages are handled (see the owner's ACCESS_INTEGRATION_PLAN.md).
- Cross-browser: `ENGINE=chromium|firefox|webkit python tests/premium_browser.py`.
