# Browser tests (Playwright for Python)

Run against a local static server from the repository root:

    python -m http.server 8810 --bind 127.0.0.1      # in one terminal
    pip install playwright && playwright install chromium
    node scripts/validate.js                          # data rules
    python tests/regression.py                        # functional regression (Teacher, Student, paywall, mocked checkout)
    python tests/general_integration.py               # General 520 records + Classic Waffles + legacy links
    python tests/student_mobile.py                    # long Student prompts at 320-480px
    python tests/features.py                          # theme, pop-out, compact view, links
    python tests/layout.py                            # 9 viewports x collections x themes
    python tests/cambridge.py                         # /cambridge/ pages, links, sitemap, nav, mocked checkout attribution
    node tests/checkout-metadata.js                   # offline test of create-checkout.js metadata

Set `WB_BASE` to test another URL (e.g. the live site; the Stripe checkout is mocked, no payment is made).
Each script exits non-zero on failure. No credentials are used.
