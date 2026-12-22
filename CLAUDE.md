# WaffleBrain — notes for Claude Code

WaffleBrain is an ESL speaking-activity app for online teachers. Plain HTML/CSS/JS,
no build step, hosted on Netlify at wafflebrain.com (Netlify builds from the
`main` branch on GitHub, and `netlify/functions/` holds the Stripe checkout
functions). Pushing to `main` publishes the live site — never push unless the
owner asks.

The owner is not a programmer. Explain changes in plain language, keep changes
narrow, and do not make unrelated "improvements".

## Terminology (use exactly these)

| Term | Meaning |
|---|---|
| **WaffleBrain** | The product |
| **Waffle** | ONE individual speaking activity (e.g. Waffle 27) |
| **Collection** | A group of Waffles: General English, IELTS, Kids, … |
| **Teacher Waffle** | The teacher presentation of a Waffle (`teacher` field) |
| **Student Waffle** | The student presentation of the same Waffle (`student` field) |

Never use "Waffle" to mean a Collection. Legacy DOM ids/CSS classes in
`index.html` / `style.css` (`waffle-select`, `waffle-list`, `waffle-trigger`, …)
refer to the **Collection** dropdown; they have not been renamed yet.

## Waffle content rules — read first: `docs/waffle-content-rules.md`

**"A Waffle should start a conversation, not conduct a conversation."**
**"Every Student Waffle should clearly initiate a conversation between the
student and the teacher."**

- `docs/waffle-content-rules.md` is the canonical Waffle content specification.
  Read it before creating, editing, reviewing or generating any Waffle.
- It applies to General English, Kids, Business and every future Collection,
  at every level and on every theme.
- New Waffles have exactly five content elements: a short Teacher Prompt, a
  short Language Focus, a Student Prompt, a Student Goal and 2–4 Conversation
  Starters. No section labels, no steps, rules or scripts.
- The Teacher side creates the interesting situation; the Student side turns
  it into a student → teacher conversation. The model for the Student side is
  the 30 standalone Student Waffles in `studentSupport.js` ("Ask your teacher
  about the best meal they've ever eaten" · Goal "Find out what made it so
  memorable" · Starters "Where was it?" / "What made it so good?" / "Would you
  go back?"):
  - Student Prompt: invites the student to talk WITH the teacher (Ask/Tell/
    Describe to/Talk to your teacher…, or another natural form) — not a
    standalone question, exercise or roleplay.
  - Student Goal: a CONVERSATION goal — what to find out about the teacher's
    experience, opinion or perspective (about 5–12 words). Not an activity
    objective. (This replaces the earlier "no Student Goal" rule.)
  - Starters: natural things to say aloud; at least one normally invites the
    teacher in (e.g. "What about you?"). No sentence-completion frames.
- It overrides older content guidance where they conflict. Superseded where
  they conflict: `design/` (incl. `prompt_philosophy.md`, `PROJECT_STATE.md`,
  `level_design.md`, `prompt_plan.md`), `wafflebrain-kids/*.md` (engines,
  Hook/Ask/Teacher/Quick/Stuck), `WaffleBrain Prompt Rewrite/`, and
  `data/waffle_system_spec.md`. Keep those files; do not rewrite them.
- Do not retrofit existing Waffles to the rules unless a task explicitly asks.
- `node scripts/validate.js` FAILS if a new Waffle (id 637+) has no Student
  Goal or not 2–4 Starters, and prints content warnings (word counts, section
  labels, lists, activity mechanics, Student Prompts not directed at the
  teacher, activity-style Goals, Starters that never invite the teacher in,
  worksheet-style Starters). Warnings do not fail the run; review them for any
  Waffle you add or change.

## Canonical Waffle data: `data/waffles.json`

`data/waffles.json` is the ONLY canonical source of Waffle content. It is an
array with one record per Waffle:

```json
{
  "id": 27,
  "collection": "general",
  "level": "A1A2",
  "category": "Describe",
  "teacher": { "prompt": "…", "constraint": "…" },
  "student": { "prompt": "…", "constraint": "…" }
}
```

- `level` is one of `A1A2`, `B1`, `B2+` (must match the `<option>` values in
  `index.html` and `LEVELS` in `app.js`).
- `constraint` is shown in the Teacher app as "Language Focus". At migration it
  was identical on both sides; the two sides may diverge later.
- `student.goal` (a conversation goal) and `student.starters` (2–4) are
  required for every NEW Waffle (see `docs/waffle-content-rules.md`); the
  Student page shows both. Existing General English records have neither; do
  not add them unless a task asks. Existing Business Goals (521–550, 611–636)
  pre-date the conversation-goal rule; leave them unless a task asks.
- Kids records (`collection: "kids"`: 551–610 and 878–895, 78 in all) use
  their own categories: Opinions & Ideas · Growing Up · Friends & People ·
  Online Life · Games & Entertainment · School · Gaming & Pixel Worlds
  (2096–2125: block-building, pixel worlds, crafting, avatars; A1A2 and B1
  only, 15 each — no brand names). All of them follow the full
  five-element model: 551–610 were rewritten as student → teacher
  conversations with a Goal and Starters (2026-09-29/30), and 878–895 were
  written that way. They are fine to use as models for new Kids Waffles.
  The Teacher category dropdown follows the selected Collection's categories.
- IELTS (662–697), Cambridge (698–733), Travel (734–769), Debate (770–805),
  Medical (806–841) and Conversation Club (842–877) were written to the full
  five-element model. Each of these Collections has its own categories:
  - IELTS: Part 1: Interview · Part 2: Long Turn · Part 3: Discussion
  - Cambridge (A1A2 = A2 Key, B1 = B1 Preliminary, B2+ = B2 First / C1
    Advanced): Interview · Long Turn · Collaborative Task · Discussion
  - Travel: Getting Around · Places to Stay · Eating Out · Travel Problems
  - Debate: Society · Technology · Education & Work · Environment
  - Medical (for healthcare workers): Patient Consultations · Explaining &
    Advising · Working in Healthcare · Health Issues
  - Conversation Club: Life Stories · Big Questions · Culture & Media · What If
- Ids 896–2095 (added 2026-09-30) bring every category at every level of the
  eight non-General Collections up to exactly 15 Waffles (Business, Kids,
  IELTS, Cambridge, Travel, Debate, Medical, Conversation Club). All follow
  the five-element model. General English already had 20–30 per
  category/level. When adding more, keep the counts balanced across levels.

### Permanent IDs — rules

- The original 520 Waffles were assigned IDs **1–520** once (2026-09-26).
- An ID is the permanent identity of a Waffle. **Never renumber, reuse or
  delete an ID**, even if the wording, category or level changes.
- New Waffles get the next unused number (currently 2126+), in any Collection.
- Teacher and Student content always live in the **same** record. Never store
  them in separate files or link them by position.

### Validate before every commit that touches Waffle data

```
node scripts/validate.js                   # core checks + content-warning summary
node scripts/validate.js --warnings        # also list every content warning
node scripts/validate.js --check-sources   # also compare against the legacy
                                           # files (fails once wording is edited;
                                           # only meaningful for the migration)
```

`scripts/migrate-waffles.js` was a one-off that built `waffles.json`. It refuses
to run if `waffles.json` exists. Do not re-run or "regenerate" the data.

## Archive / historical files — do NOT edit as alternate sources

These are kept for history only (clean-up is planned for a later phase; do not
delete, move or rename them without the owner's instruction):

- `data/prompts.json` — legacy Teacher prompts (source of `teacher` side)
- `data/prompts_original.json` — legacy Student prompts (source of `student` side)
- everything in `WaffleBrain Prompt Rewrite/`
- `design/*.md` prompt drafts
- backup copies outside this repo (`../waffle brainLAST.WORKING.SITE01`, zips)

## App structure

- `collections.js` — the ONE list of Collections (id, display name, locked).
  `app.js` (Collection menu), `student.js` (Student page header) and
  `scripts/validate.js` (allowed `collection` values) all read it. To add a
  Collection, add it here — nowhere else.
- `index.html` + `app.js` + `engine.js` — Teacher app. `engine.js` (global `WB`)
  loads `data/waffles.json`, filters by collection + level + category, and draws
  with a shuffle-bag. `WB.getById(id)` looks up a Waffle. Teacher history stores
  Waffle IDs.
- `student.html` + `student.js` + `studentSupport.js` — Student app. By
  default shows 30 separate standalone student activities hard-coded in
  `studentSupport.js`. With `?collection=business&level=…` (the Teacher
  page's "Student" link adds this, plus `&category=…` when a category is
  selected) it instead shows that Collection's Student Waffles from
  `waffles.json` at that level (and in that category).
- Both pages show the current Collection through a Collection control and
  picker (emoji + name, with a small PREMIUM tag on the Teacher page and a
  small Pro tag on the Student page for premium Collections); neither has a
  header badge. Both pages set `body[data-collection]`. There is ONE
  Collection accent-colour system, shared by Teacher and Student Mode: in
  `style.css` each of the nine non-General Collections sets two colours,
  `--ac` (deep, for text on cream) and `--br` (bright, for chips on navy);
  buttons, focus rings, the selected menu item, the filtered category and
  the card's top edge all follow from those, on both pages. There is no
  Each Collection also has its own page colour and background pattern (the original WaffleBrain look): section 8 of
  `style.css` sets `--hue`, `--po` (pattern strength), `--tl`/`--td` (light/dark tint) and a mask pattern per Collection
  (General is the default look: the Student page removes `data-collection` for it, so its rules also match `body:not([data-collection])`).
  separate Student Collection palette — a Collection looks the same accent
  colour on Teacher and Student. Student-only styling (for example the
  Waffle Starters box tint) may exist for elements that are part of the
  Student experience, but it must not be a second per-Collection palette.
  General English is the default (no `data-collection` needed). A new
  Collection needs its own block there.
- Offline: `sw.js` (service worker, registered at the end of `app.js` and
  `student.js`) saves the pages and `data/waffles.json`; it fetches from the
  network first and only uses saved copies offline. If you add, rename or
  remove a file the pages load, update its `PRECACHE` list and bump
  `CACHE_VERSION`. It deliberately ignores `/wafflebrain-kids/`.
- Security headers: `index.html` and `student.html` carry a
  Content-Security-Policy `<meta>` tag allowing only this site, Google Fonts
  and Google Analytics. No inline scripts (the Analytics set-up lives in
  `analytics.js`); there is no inline `<style>` any more (the old sha256 hash was
  removed from the CSP), so keep all styling in `style.css`. A new outside service (e.g. Stripe)
  must be added to the CSP.
- Publishing: `_config.yml` `exclude:` keeps internal files (this file,
  `design/`, `docs/`, `WaffleBrain Prompt Rewrite/`, `scripts/`, internal
  `.md` notes) in git but off the website. Never exclude a file the app
  loads. `.gitignore` blocks secrets (`.env`), Windows/macOS clutter and
  build output.
- SEO / sharing: `robots.txt`, `sitemap.xml`, Open Graph + Twitter tags and
  JSON-LD (`WebApplication` + `LearningResource`, in `index.html`). The
  share image is `images/og-image.png` (1200×630).
- Printable packs (e.g. Teachers Pay Teachers): `node scripts/export-pdf.js
  --collection=Kids --subcategory="Gaming & Pixel Worlds" [--level=B1]
  [--paper=a4|letter|both] [--format=html|pdf|both]` (`--help` lists all
  options). Reads `data/waffles.json` only; writes 4-cards-per-page HTML (and
  PDF if Playwright or Puppeteer is installed) to `dist/pdf-packs/`, which is
  git-ignored and never published. The footer text is `FOOTER` at the top.
- Premium Collections (paywall): `isPremium: true` in `collections.js`
  (currently IELTS, Cambridge, Medical). On the Teacher page they show a 🔒
  in the Collection menu and choosing one opens the paywall (`<dialog
  id="paywall">` in `index.html`) unless this browser has Pro access.
  `js/payment.js` (global `WaffleAccess`) holds Pro status
  (`localStorage` key `waffle_pro_unlocked`), the testing toggle
  (`?pro=true` / `?pro=false`) and checkout: `handleStripeCheckout()` POSTs
  to `/.netlify/functions/create-checkout` and goes to the returned Stripe
  Checkout URL; on return (`/?session_id=cs_…`) `verify-checkout` must answer
  `{ paid: true }` before Pro is unlocked. The two functions are in
  `netlify/functions/` (Stripe library listed in `package.json`; Netlify
  settings and internal-file 404s in `netlify.toml`). They need the Netlify
  environment variables `STRIPE_SECRET_KEY` and `PRICE_ID` (see
  `.env.example`). NEVER put a secret key (`sk_…`) in any file in this
  repository; `.env` is git-ignored and for local testing only. The
  `/.netlify/functions/…` paths only work when the site is deployed on
  Netlify (not GitHub Pages). This is still front-end gating: every Waffle
  is public in `data/waffles.json`, and the Student page is not locked
  (students of a Pro teacher must be able to open the Student link).
- `wafflebrain-kids/` — separate copy of the app with its own data. Live at
  `/wafflebrain-kids/`. Do not modify unless asked.

## Testing locally

`fetch()` needs HTTP, so serve the folder:
`python -m http.server 8765` then open http://127.0.0.1:8765/index.html


## "Studio" redesign (Dec 2026, branch `redesign/studio-2`)

- Look: dark navy default, warm-cream light theme chosen with the sun button;
  the choice is remembered in localStorage `wb_theme` and shared by both pages.
  `theme.js` (tiny, loaded in `<head>`) sets `data-theme` / `data-view` before
  first paint. Fonts: Fraunces (Teacher prompt) and Plus Jakarta Sans.
- Layout: desktop (>= 1000px) = sidebar listing the Collections + workspace.
  Narrower windows, or "Compact view" (sessionStorage `wb_view`), = one centred
  column. `shell.js` holds the shared chrome (theme toggle, compact toggle,
  pop-out, intro strip, ticket header, prompt fitting). The collection list,
  Level, Activity and all state logic are unchanged and keep their old IDs.
- Pop-out: opens `index.html|student.html?collection&level&category&waffle=<id>&view=compact`
  in a small window. `?waffle=` is used once, only if it belongs to that
  Collection/level/category (Student General: an id, except the "Classic Waffles" topic = index into the 30 studentSupport.js Waffles).
- Prompt text is only shrunk down to sensible floors (Teacher 22px desktop /
  19px compact); beyond that the page scrolls naturally.
- Price wording: the only price in the app is the paywall button "Unlock Lifetime
  Access — $9.99" (and the matching menu note). The real Stripe price lives in
  the `PRICE_ID` Netlify variable and cannot be checked from this repo; if it
  ever changes, update `collections.js` (group note) and `index.html`.
- `sw.js` `CACHE_VERSION` is `v4`; add any new file to `PRECACHE` and bump it.

## Cambridge Speaking Part 2 pages (Dec 2026)

`/cambridge/` (hub), `/cambridge/b2-first-speaking-part-2/`, `/cambridge/c1-advanced-speaking-part-2/` are
GENERATED from `data/cambridge-part2.json` by `node scripts/build-cambridge.js --publish`. Never hand-edit the
generated HTML; change the data or the script and rebuild. Full notes: `docs/cambridge-part2.md`. Tests:
`python tests/cambridge.py`. The pages must keep the site CSP (no inline
script/style), use only letter shortcuts, and carry the AI-illustration acknowledgement.

## Technical SEO release (Dec 2026)

Notes: `docs/technical-seo-release.md`. Tests: `tests/seo_release.py`, `tests/seo_nojs.py`, `tests/seo_layout_shift.py`.
- `/speaking-prompts/` is GENERATED: `python scripts/build-speaking-prompts.py`. Never hand-edit it.
- The Part 3 pages list their tasks as plain HTML (built by `scripts/build-part3.py`); teacher notes stay out of that list.
- `netlify.toml` caches ONLY `/fonts/*` and `/images/*`. Never add header rules for HTML, JS, JSON, `sw.js` or `/.netlify/functions/`.
- Fonts use `font-display: optional` for the two preloaded files (no layout shift). The prompt data file is preloaded in `index.html` and `student.html`.
- Logos are WebP (`images/logo-clean*.webp`); `sw.js` is at `v9`.
## Cambridge Parts 1, 4 and mock test (Dec 2026)

Notes: `docs/cambridge-practice.md`. Test: `tests/cambridge_practice.py`.
- `/cambridge/practice/interview/`, `/discussion/` and `/mock/` are GENERATED by `python scripts/practice/build_pages.py`. Never hand-edit them.
- Questions are DATA, edited directly: `cambridge/practice/data/questions.json`, `bank-extra.json`, `part4-links.json`.
- The same row of parts (Part 1 to 4, mock test) appears on every Cambridge page; it comes from the three generators (`build-cambridge.js`, `build-part3.py`, `scripts/practice/build_pages.py`).
- Teacher-line wording is our own ("Teacher can say"). Do not copy Cambridge examiner scripts.
