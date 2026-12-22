#!/usr/bin/env python3
"""Builds ONE crawlable static page, /speaking-prompts/, from data/waffles.json:
what the six FREE collections contain, with two real sample prompts each, plus a factual note about premium collections (no premium prompt text).
Run from the repository root:  python scripts/build-speaking-prompts.py   (writes speaking-prompts/index.html; never hand-edit that file)
No inline script/style (site CSP). Reuses /cambridge/cambridge.css and /cambridge/guides/guides.css for layout."""
import json, html, sys, os, collections
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out = os.path.join(root, 'speaking-prompts', 'index.html')
data = json.load(open(os.path.join(root, 'data/waffles.json'), encoding='utf-8'))
esc = html.escape
FREE = [('general', 'General English', ''), ('business', 'Business English', ''), ('kids', 'Kids', ''), ('travel', 'Travel', ''), ('debate', 'Debate', ''), ('conversation-club', 'Conversation Club', '')]   # no invented blurbs: contents come from the data
LV = {'A1A2': 'A1/A2', 'B1': 'B1', 'B2+': 'B2+'}
by = collections.defaultdict(list)
for w in data: by[w['collection']].append(w)
total = len(data); prem = sum(len(v) for k, v in by.items() if k in ('medical', 'ielts', 'cambridge', 'hospitality')); free = total - prem
secs = []
for cid, name, blurb in FREE:
    ws = by[cid]; lv = collections.Counter(w['level'] for w in ws); cats = sorted({w['category'] for w in ws})
    samples, seen = [], set()
    for w in ws:                      # first B1-level prompt in two different categories (deterministic)
        if w['level'] == 'B1' and w['category'] not in seen:
            seen.add(w['category']); samples.append(w)
        if len(samples) == 2: break
    li = ''.join(f'<li><strong>{esc(s["category"])} (B1):</strong> {esc(s["teacher"]["prompt"])}</li>' for s in samples)
    secs.append(f'''<h2>{esc(name)}</h2>
<p>{len(ws)} prompts at three levels ({', '.join(f'{LV[k]}: {v}' for k, v in sorted(lv.items()))}). Activities: {esc(', '.join(cats))}.</p>
<p class="small">Two sample teacher prompts:</p><ul>{li}</ul>
<p><a href="/student.html?collection={cid}&amp;level=B1">Try {esc(name)} in Student Mode</a> &middot; <a href="/">Open the teacher view</a></p>''')
page = f'''<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self' https://cloudflareinsights.com; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>Free Speaking Prompt Collections for English Lessons | WaffleBrain</title>
<meta name="description" content="What is inside WaffleBrain's free speaking prompt collections: General English, Business, Kids, Travel, Debate and Conversation Club, with sample prompts at A1 to B2+.">
<link rel="canonical" href="https://wafflebrain.com/speaking-prompts/">
<meta property="og:type" content="website"><meta property="og:site_name" content="WaffleBrain"><meta property="og:url" content="https://wafflebrain.com/speaking-prompts/">
<meta property="og:title" content="Free Speaking Prompt Collections for English Lessons | WaffleBrain">
<meta property="og:description" content="Sample prompts and contents of WaffleBrain's free collections, A1 to B2+.">
<meta property="og:image" content="https://wafflebrain.com/images/og-image.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="https://wafflebrain.com/images/og-image.png">
<script src="/analytics.js"></script>
<script type="application/ld+json">{json.dumps({"@context":"https://schema.org","@graph":[{"@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"WaffleBrain","item":"https://wafflebrain.com/"},{"@type":"ListItem","position":2,"name":"Speaking prompt collections","item":"https://wafflebrain.com/speaking-prompts/"}]},{"@type":"CollectionPage","name":"Free speaking prompt collections","url":"https://wafflebrain.com/speaking-prompts/","inLanguage":"en","isAccessibleForFree":True}]})}</script>
<link rel="preload" href="/fonts/fraunces-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/plus-jakarta-sans-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/fonts/fonts.css">
<script src="/theme.js"></script>
<link rel="stylesheet" href="/cambridge/cambridge.css">
<link rel="stylesheet" href="/cambridge/guides/guides.css">
<link rel="icon" href="/images/favicon.ico">
<link rel="apple-touch-icon" href="/images/apple-touch-icon.png">
<meta name="theme-color" content="#0E2347">
</head>
<body class="cam guide-page guide-hub">
<header class="cam-top">
  <a class="cam-logo" href="/" aria-label="WaffleBrain home"><span class="logo-img" role="img" aria-label="WaffleBrain"></span></a>
  <nav class="cam-nav" aria-label="Main"><a href="/cambridge/">Cambridge practice</a><a href="/cambridge/guides/">Guides</a><a href="/">WaffleBrain app</a><a href="/student.html">Student Mode</a></nav>
</header>
<main class="cam-main">
<div class="guide hub">
<h1>Free speaking prompt collections</h1>
<p class="lede">WaffleBrain has {total:,} speaking prompts for online and in-person English lessons. {free:,} are free to use with no sign-in; the rest are in four Premium collections. Each prompt gives the teacher a situation and a language focus, and gives the student a goal and conversation starters.</p>
{chr(10).join(secs)}
<h2>Premium collections</h2>
<p>Medical, IELTS-style, Cambridge-style and Hospitality collections ({prem:,} prompts) are Premium (US$9.99, lifetime access, as shown in the app). The free <a href="/cambridge/">Cambridge Speaking Part 2 and Part 3 practice</a> pages are separate and stay free.</p>
<p class="small">WaffleBrain is an independent resource and is not affiliated with or endorsed by Cambridge University Press &amp; Assessment.</p>
</div>
</main>
<footer class="cam-foot"><p><a href="/">WaffleBrain</a> &middot; <a href="/cambridge/">Cambridge practice</a> &middot; <a href="/cambridge/guides/">Guides</a> &middot; <a href="/privacy.html">Privacy</a></p></footer>
<script src="/cambridge/cambridge.js"></script>
</body>
</html>
'''
open(out, 'w', encoding='utf-8', newline='\n').write(page); print('wrote', out, len(page), 'bytes')
