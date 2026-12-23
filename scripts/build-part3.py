#!/usr/bin/env python3
"""Builds the Speaking Part 3 collaborative-task practice pages for B2 First and C1 Advanced.

Run from the repository root:  python scripts/build-part3.py
Inputs : the lab prototype files kept in cambridge/part3/ (part3-tasks.json, part3.js, part3-lib.js, part3.css)
Outputs: cambridge/b2-first-speaking-part-3/index.html, cambridge/c1-advanced-speaking-part-3/index.html
The pages are plain HTML + same-origin JS/CSS. No inline script or style (the site CSP forbids both).
"""
import json, os, html

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://wafflebrain.com'
CSP = ("default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self'; font-src 'self'; "
       "img-src 'self' data:; connect-src 'self' https://cloudflareinsights.com; manifest-src 'self'; worker-src 'self'; "
       "object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests")
ACK = ("Independent Cambridge-style practice material written for WaffleBrain. It is not affiliated with or endorsed by "
       "Cambridge University Press &amp; Assessment, and it is not official exam material.")
esc = html.escape

LEVELS = {
    'b2': dict(slug='b2-first-speaking-part-3', name='B2 First', long='B2 First Speaking Part 3',
               title='B2 First Speaking Part 3 Practice with Timer | WaffleBrain',
               desc='Free Cambridge-style B2 First Speaking Part 3 practice: one question, five ideas, a reading timer, a 2-minute discussion and a 1-minute decision. No sign-in.',
               guide='/cambridge/guides/b2-first-speaking-part-3-guide/', part2='/cambridge/b2-first-speaking-part-2/',
               other=('C1 Advanced', '/cambridge/c1-advanced-speaking-part-3/'),
               facts=['You and your partner talk to each other. The examiner gives the instructions but does not join in.',
                      'You see a discussion question and five written ideas. You do not have to talk about all five.',
                      'You have about 15 seconds to look at the task, then about 2 minutes to discuss it together.',
                      'Then you have about 1 minute to decide something together. You are not marked down if you do not agree.']),
    'c1': dict(slug='c1-advanced-speaking-part-3', name='C1 Advanced', long='C1 Advanced Speaking Part 3',
               title='C1 Advanced Speaking Part 3 Practice with Timer | WaffleBrain',
               desc='Free Cambridge-style C1 Advanced Speaking Part 3 practice: a central question, five ideas, reading timer, 2-minute discussion and 1-minute decision.',
               guide='/cambridge/guides/c1-advanced-speaking-part-3-guide/', part2='/cambridge/c1-advanced-speaking-part-2/',
               other=('B2 First', '/cambridge/b2-first-speaking-part-3/'),
               facts=['You and your partner talk to each other. The examiner gives the instructions but does not join in.',
                      'You see a central question and five written ideas. You are expected to discuss some or all of them.',
                      'You have about 15 seconds to look at the task, then about 2 minutes to discuss it together.',
                      'A second question follows, and you have about 1 minute to reach a decision together.']),
}


def part_nav(key):
    l = 'c1-advanced' if key == 'c1' else 'b2-first'
    q = '?level=c1' if key == 'c1' else ''
    items = [('/cambridge/practice/interview/' + q, 'Part 1 interview', False), (f'/cambridge/{l}-speaking-part-2/', 'Part 2 long turn', False),
             (f'/cambridge/{l}-speaking-part-3/', 'Part 3 collaborative task', True), ('/cambridge/practice/discussion/' + q, 'Part 4 discussion', False),
             ('/cambridge/practice/mock/' + q, 'Mock test', False)]
    return '<nav class="parts-row" aria-label="Speaking parts">' + ''.join(f'<a href="{h}"' + (' aria-current="page"' if cur else '') + f'>{t}</a>' for h, t, cur in items) + '</nav>'


def head(L, path):
    jsonld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'WaffleBrain', 'item': SITE + '/'},
            {'@type': 'ListItem', 'position': 2, 'name': 'Cambridge practice', 'item': SITE + '/cambridge/'},
            {'@type': 'ListItem', 'position': 3, 'name': L['long'], 'item': SITE + path}]},
        {'@type': 'LearningResource', 'name': L['long'] + ': collaborative task practice', 'description': L['desc'], 'url': SITE + path,
         'inLanguage': 'en', 'isAccessibleForFree': True, 'learningResourceType': 'Speaking activity',
         'educationalUse': 'Speaking practice', 'teaches': 'Spoken English', 'educationalLevel': L['name'],
         'audience': {'@type': 'EducationalAudience', 'educationalRole': ['teacher', 'student']}}]}
    return f'''<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="{CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>{esc(L['title'])}</title>
<meta name="description" content="{esc(L['desc'])}">
<link rel="canonical" href="{SITE}{path}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="WaffleBrain">
<meta property="og:url" content="{SITE}{path}">
<meta property="og:title" content="{esc(L['title'])}">
<meta property="og:description" content="{esc(L['desc'])}">
<meta property="og:image" content="{SITE}/images/cambridge/og-cambridge.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="WaffleBrain Cambridge-style speaking practice">
<meta name="twitter:title" content="{esc(L['title'])}">
<meta name="twitter:description" content="{esc(L['desc'])}">
<meta name="twitter:image" content="{SITE}/images/cambridge/og-cambridge.jpg">
<meta property="og:locale" content="en_GB">
<meta name="twitter:card" content="summary_large_image">
<script src="/analytics.js"></script>
<script type="application/ld+json">
{json.dumps(jsonld, indent=2)}
</script>
<link rel="preload" href="/fonts/fraunces-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/plus-jakarta-sans-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/fonts/fonts.css">
<script src="/theme.js"></script>
<link rel="stylesheet" href="/cambridge/cambridge.css">
<link rel="stylesheet" href="/cambridge/part3/part3.css">
<link rel="icon" href="/images/favicon.ico">
<link rel="apple-touch-icon" href="/images/apple-touch-icon.png">
<meta name="theme-color" content="#0E2347">
</head>
'''


def task_index(key):
    # Static, crawlable list of this level's tasks: situation, question, the five ideas and the decision question.
    # Teacher notes and the model dialogue are NOT listed here (they stay in the interactive teacher view).
    with open(os.path.join(ROOT, 'cambridge', 'part3', 'part3-tasks.json'), encoding='utf-8') as f:
        tasks = [x for x in json.load(f)['tasks'] if x['level'] == key]
    out = []
    for x in tasks:
        ideas = ''.join(f'<li>{esc(o)}</li>' for o in x['options'])
        out.append(f'<article class="task-static"><h3>{esc(x["title"])} <span class="small">({esc(x["theme"])})</span></h3>'
                   f'<p>{esc(x["context"])}</p><p><strong>Discuss:</strong> {esc(x["question"])}</p><ul>{ideas}</ul>'
                   f'<p><strong>Then decide:</strong> {esc(x["decision"])}</p></article>')
    return ''.join(out)


def page(key):
    L = LEVELS[key]
    path = f"/cambridge/{L['slug']}/"
    facts = ''.join(f'<li>{esc(f)}</li>' for f in L['facts'])
    return head(L, path) + f'''<body class="cam" data-mode="exam" data-level="{key}">
<header class="cam-top">
  <a class="cam-logo" href="/" aria-label="WaffleBrain home"><span class="logo-img" role="img" aria-label="WaffleBrain"></span></a>
  <nav class="cam-nav" aria-label="Main">
    <a href="/cambridge/">Cambridge practice</a>
    <a href="/cambridge/guides/">Guides</a>
    <a href="/">WaffleBrain app</a>
    <a href="/student.html">Student Mode</a>
  </nav>
  <button type="button" class="theme-btn" id="theme-toggle" aria-pressed="false" aria-label="Light theme" title="Switch between dark and light theme"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="4" fill="currentColor"/><path d="M10 1.5v2.2M10 16.3v2.2M1.5 10h2.2M16.3 10h2.2M4 4l1.5 1.5M14.5 14.5L16 16M16 4l-1.5 1.5M5.5 14.5L4 16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>
</header>
<main class="cam-main">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">WaffleBrain</a> / <a href="/cambridge/">Cambridge practice</a> / {esc(L['long'])}</nav>
{part_nav(key)}
<h1>{esc(L['long'])}: collaborative task practice</h1>

<div class="toolbar">
<div class="modebar">
  <div class="seg" role="group" aria-label="Practice mode">
    <button type="button" class="seg-btn" data-mode="exam" aria-pressed="true">Exam practice</button>
    <button type="button" class="seg-btn" data-mode="guided" aria-pressed="false">Guided practice</button>
  </div>
</div>
<div class="lab-controls">
  <label for="task-select">Task <select id="task-select"></select></label>
  <label for="prep-select">Reading time <select id="prep-select"><option value="10">10 seconds</option><option value="15" selected>15 seconds (exam)</option><option value="20">20 seconds</option></select></label>
  <button type="button" class="btn ghost" id="sound-btn" aria-pressed="false">Sound: off</button>
</div>
</div>

<div class="present-host">
<section class="present-wrap" id="stage" aria-labelledby="task-title">
  <header>
    <p class="eyebrow" id="task-eyebrow">Task</p>
    <h2 id="task-title">Practice task</h2>
  </header>
  <ol class="phase-steps" id="phase-steps" aria-label="Phases">
    <li data-phase="prep">1. Read</li><li data-phase="discuss">2. Discuss</li><li data-phase="decide">3. Decide</li>
  </ol>
  <div class="timer" id="timer" data-timer>
    <div class="timer-read"><span class="timer-time" id="time" aria-hidden="true">0:15</span><span class="timer-mode" id="phase-label">Ready</span></div>
    <div class="timer-bar" aria-hidden="true"><span id="bar"></span></div>
    <div class="timer-controls">
      <button type="button" class="btn primary" id="start-btn">Start: reading time</button>
      <button type="button" class="btn" id="pause-btn" disabled>Pause</button>
      <button type="button" class="btn" id="next-btn" disabled>Next phase</button>
      <button type="button" class="btn" id="reset-btn">Reset</button>
      <button type="button" class="btn" id="present-btn">Full screen</button>
    </div>
    <p class="timer-status sr-live" id="status" role="status" aria-live="polite"></p>
  </div>
  <div class="ring" id="ring" role="group" aria-label="Discussion question and five ideas"></div>
  <p class="decision-q" id="decision-q" hidden></p>
  <p class="instruction not-in-present"><span class="label">Teacher can say</span> <span id="examiner-line"></span></p>
</section>
</div>

<section class="how not-in-present" aria-labelledby="how-h">
  <h2 id="how-h">How {esc(L['long'])} works</h2>
  <ul>{facts}</ul>
  <p class="small">These are Cambridge-style tasks written for practice. Exact wording and timing in the real exam may differ. Read the full <a href="{L['guide']}">{esc(L['long'])} guide</a>, or practise the long turn first with <a href="{L['part2']}">{esc(L['name'])} Speaking Part 2</a>.</p>
</section>

<section class="not-in-present" aria-labelledby="set-h">
  <h2 id="set-h">Tasks in this set</h2>
  <p class="small">Original practice tasks written for WaffleBrain. Choose any of them from the Task menu in the practice area above.</p>
  {task_index(key)}
</section>

<section class="not-in-present" aria-labelledby="share-h">
  <h2 id="share-h">Student link</h2>
  <p class="lab-note" data-teacher>Send this link to a student. It opens the same task on their phone, in Exam practice, with teacher notes hidden. No registration.</p>
  <div class="lab-controls" data-teacher>
    <input class="field link-box" id="student-link" type="text" readonly aria-label="Student link">
    <button type="button" class="btn" id="copy-btn">Copy student link</button>
    <span class="sr-live" id="copy-status" role="status" aria-live="polite"></span>
  </div>
</section>

<section class="guided guided-box" id="guided" aria-labelledby="g-h">
  <h3 id="g-h">Guided practice <span class="guided-note">(hidden in Exam practice)</span></h3>
  <details open><summary>How the task runs</summary>
    <ul>
      <li><strong>Read</strong> (15 seconds in the exam): look at the question and the five ideas. Do not speak yet.</li>
      <li><strong>Discuss</strong> (about 2 minutes): talk to your partner about the question. You do not need to cover every idea.</li>
      <li><strong>Decide</strong> (about 1 minute): answer the decision question together.</li>
    </ul>
  </details>
  <details open><summary>Interacting with your partner</summary><ul id="hints"></ul></details>
  <details open><summary>Useful language</summary><div id="lang" class="expr"></div></details>
  <details data-teacher><summary>Teacher notes</summary><ul id="tnotes"></ul></details>
  <details data-teacher><summary>Example conversation (show after the pair has tried)</summary><ul class="convo" id="convo"></ul><p class="lab-note">An example only, not a model answer. Real discussions vary.</p></details>
</section>

<section class="not-in-present" aria-labelledby="time-h">
  <h2 id="time-h">About the timings</h2>
  <p class="lab-note" id="timing-note"></p>
  <p class="small">Looking for the other level? Try <a href="{L['other'][1]}">{esc(L['other'][0])} Speaking Part 3</a>.</p>
  <p class="small">Part 4 follows Part 3: read the <a href="/cambridge/{'c1-advanced' if key == 'c1' else 'b2-first'}-speaking-questions/">{L['name']} Speaking questions for Part 1 and Part 4</a>.</p>
</section>

<section class="more" aria-labelledby="more-h">
  <h2 id="more-h">More free speaking activities from WaffleBrain</h2>
  <ul class="more-cards">
    <li><a href="/"><strong>Open WaffleBrain (free)</strong><span>Teacher view: General English, Business, Kids, Travel, Debate and Conversation Club, three levels from A1 to B2+.</span></a></li>
    <li><a href="/student.html"><strong>Student Mode (free, no sign-in)</strong><span>Share one link and your student opens the same activities on their own device.</span></a></li>
    <li><a href="/cambridge/"><strong>Cambridge Speaking Part 2 practice</strong><span>Free picture tasks with a one-minute timer and a partner question, for B2 First and C1 Advanced.</span></a></li>
  </ul>
</section>
</main>
<footer class="cam-foot">
  <p class="ack">{ACK}</p>
  <p><a href="/">WaffleBrain</a> &middot; <a href="/cambridge/">Cambridge practice</a> &middot; <a href="/cambridge/guides/">Guides</a> &middot; <a href="/privacy.html">Privacy</a></p>
</footer>
<script src="/cambridge/part3/part3-lib.js"></script>
<script src="/cambridge/part3/part3.js"></script>
</body>
</html>
'''


def main():
    for key, L in LEVELS.items():
        d = os.path.join(ROOT, 'cambridge', L['slug'])
        os.makedirs(d, exist_ok=True)
        out = os.path.join(d, 'index.html')
        with open(out, 'w', encoding='utf-8', newline='\n') as f:
            f.write(page(key))
        print('wrote', os.path.relpath(out, ROOT))


if __name__ == '__main__':
    main()
