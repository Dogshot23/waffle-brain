# Technical SEO release (22 Dec 2026)

What changed and why. Evidence and measurements are in the owner report that came with this release.

1. Part 3 pages: the tasks (situation, question, five ideas, decision question) are plain HTML, so they are readable without JavaScript. The heading no longer says "Loading...".
2. `/speaking-prompts/`: one static page describing the six free collections with two sample prompts each (generated from `data/waffles.json`).
3. Home page: noscript note, footer links to Cambridge practice, the guides and the new page; shorter meta description; the introduction strip is no longer `hidden` in the HTML (a dismissed state is set by `theme.js` before first paint).
4. Student Mode: its own social-preview title and description (it used the home page's) and shorter title and description.
5. Kids app (`/wafflebrain-kids/`): real titles and a description, `noindex`, removed from the sitemap (the Kids collection is in the main app); logo resized from 1.5 MB to 55 KB.
6. Layout shift: preloaded fonts with `font-display: optional`, reserved heights for the level buttons, the prompt text and the Part 3 ring.
7. Speed: logos converted to WebP (170 KB to 34 KB); the prompt data file is preloaded.
8. Caching: fonts 30 days, images 1 day (+ background refresh). Nothing else is cached; payment functions untouched.
9. Guides: the "On this page" label is no longer an `h2` before the `h1`.

Not changed: Stripe and payment code, pricing, CSP, prompt data, the visual design.
Prompt data file (1.7 MB, about 250 KB compressed): splitting it per collection was measured and judged not worth the risk now (see report).
