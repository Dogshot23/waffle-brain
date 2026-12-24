# WaffleBrain release checklist

Run before EVERY deployment. Start a local server first (python -m http.server 8765) and set WB_BASE=http://127.0.0.1:8765.

## Layout, zoom and accessibility (added 24 Dec 2026 after the sidebar zoom bug)
1. `python tests/zoom_layout.py` : simulated reduced viewports (4 screen sizes x 7 zoom levels, plus short windows 400-700 px high), Teacher and Student, dark and light, normal and compact. It is NOT real browser zoom.
2. `WB_REAL_ZOOM=1 python tests/zoom_layout.py` : REAL browser zoom 100 to 300 percent (opens visible Chromium windows for about 5 minutes; do not touch the mouse meanwhile).
3. `python tests/layout_audit.py` : every page type at several zooms and short heights: sideways scrolling, controls off screen, text clipped, contrast.
4. Look at the sidebar by eye at 150 percent zoom in a real browser, scrolled right down. The cream panel must reach the bottom and the list must scroll inside it.

## Existing suites
`python tests/regression.py`, `cambridge_free.py`, `cambridge.py`, `cambridge_practice.py`, `cambridge_part3.py`, `final_design.py`, `seo_release.py`, `sitemap_strict.py`, `seo_nojs.py`, `student_mobile.py`.

## Payment and entitlements
js/payment.js, create-checkout.js, verify-checkout.js unchanged unless the owner approved a change; the old Pro flag still opens the old Collections.
