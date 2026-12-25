# Premium Part 2 photograph practice (B2 First pairs, C1 Advanced trios)

Status: release candidate on branch `feature/premium-part2` (local; not deployed).

## What it adds
- 10 B2 First photograph PAIRS (`b2-p2-01..10`) and 10 C1 Advanced photograph TRIOS (`c1-p2-01..10`, candidate chooses two of three).
- One free sample per level: `b2-p2-04` (Holidays) and `c1-p2-01` (Creativity). Everything else needs an owner pass or a class link.
- 10 new Premium mock tests (`b2-mock-p26..30`, `c1-mock-p26..30`) whose two Part 2 turns use the new photographs.
- Page `/premium/part2/` (timer, Exam and Guided modes, photograph enlarging, C1 picture choosing, teacher section, student link). Mock page `/premium/mock/` shows the photographs on its Part 2 steps.

## How the photographs are protected
- The photographs are NOT files on the website. Each one is AES-256-GCM encrypted (`netlify/functions/_premium/data/<id>.<a|b|c>.<std|lg>.img.enc`, same WBP1 container as the text blobs) and read only by the `premium-content` function.
- `GET premium-content?item=ID&img=a|b|c&size=std|lg` answers `{src:'data:image/webp;base64,...'}` after the same checks as the item itself (free item, owner pass, or class pass scoped to that item). A mock test may add `&of=ITEM` for the photographs of its own two Part 2 items only. Answers are `private, no-store`.
- No CSP change: pages already allow `img-src 'self' data:`.
- Original PNG masters and the plain WebP files live outside the repository (`36_premium_part2`, folders `*_masters_ORIGINAL` and `web_private`). Only encrypted files are committed.

## Rebuilding
1. Edit `23_premium_rc/content_p2_b2.py` or `content_p2_c1.py`, then `python -I 23_premium_rc/build_part2_json.py` and `python -I 23_premium_rc/validate_p2.py`.
2. Photographs: `python -I scripts/process-cambridge-images.py <masters> <out> bank` (1200x800 inline, full-size `-large`).
3. Encrypt with the production key: `python -I 36_premium_part2/build_repo_data.py` (reads the key from the private file, prints nothing). Existing 50 item files are left as deployed.
4. Tests: `node --test tests/*.test.js`, `python tests/premium_part2.py` (and the other suites).

## Honest limits
Written by AI, reviewed by AI only. No qualified examiner has approved any of it. "Cambridge-style", never "official".
