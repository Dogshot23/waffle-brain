# Cambridge Speaking Part 2 practice pages (/cambridge/)

Free photograph practice for B2 First (6 tasks x 2 photos) and C1 Advanced (4 tasks x 3 photos).
Static, crawlable pages generated from one data file. No framework, no runtime fetch.

## Files
- `data/cambridge-part2.json`: ALL content (tasks, questions, partner questions, guided support, model answers, alt text, acknowledgement text).
- `scripts/build-cambridge.js`: generator. `node scripts/build-cambridge.js --publish` writes `cambridge/index.html` and `cambridge/<exam-slug>/index.html`. Without `--publish` it adds `noindex` and a prototype banner. A task is only built when all of its photographs exist in `images/cambridge/`.
- `scripts/process-cambridge-images.py`: master PNG (3:2) -> `images/cambridge/<name>.webp` (1200x800) and `<name>-large.webp` (native size, never upscaled). Masters are NOT in the repo (kept by the owner, with their content credentials).
- `cambridge/cambridge.css`, `cambridge/cambridge.js`: look and behaviour (theme tokens copied from `style.css`; no inline script or style, so the site's CSP is unchanged).
- `images/cambridge/og-cambridge.jpg`: 1200x630 link-preview image (no text).
- Tests: `tests/cambridge.py` (release checks), `tests/checkout-metadata.js` (offline test of the checkout function).

## Behaviour to keep
- Exam practice is the default; Guided practice sits in a sticky selector. The chosen mode is kept per browser tab (`sessionStorage` key `wb_cam_mode`). `?mode=` overrides it. `?view=student` = Exam, teacher notes hidden.
- Shortcuts are single letters only (T R G P F ?, Esc); Space and arrows belong to the main app and are never used.
- Every page carries the AI-illustration acknowledgement (`acknowledgement` in the data file).
- Wording is "Cambridge-style": Cambridge does not publish exact examiner wording. The C1 partner follow-up is a question (an adaptation).

## Adding or changing a task
Edit `data/cambridge-part2.json`, add the processed images, run the build with `--publish`, run `python tests/cambridge.py`, add the URL to `sitemap.xml` only if it is a new page (tasks are anchors on the exam page, not separate URLs).

## Analytics and attribution (privacy-friendly)
- Page views: Cloudflare Web Analytics via `analytics.js` (cookieless). Search: Google Search Console.
- Sales attribution: links from the Cambridge pages to the app use `/?from=cambridge`. `js/payment.js` keeps that one allow-listed word in `sessionStorage` (`wb_from`, this tab only), removes it from the address bar, and sends it with the checkout request. `netlify/functions/create-checkout.js` adds it to the Stripe Session as `metadata.source` ONLY if it is exactly in `ALLOWED_SOURCES`.
- Not built (deliberately): custom event counters (Netlify Blobs has no atomic increment and the free plan is credit-limited).
