# -*- coding: utf-8 -*-
"""Builds the free B1 Preliminary-style speaking pathway (static HTML).
Run from the repository root:  python scripts/build-b1.py
Data: scripts/b1_data.py (edit that, never the generated pages). Reuses /cambridge/cambridge.css and /cambridge/cambridge.js.
Outputs: cambridge/b1-preliminary/, b1-preliminary-speaking-part-1..4/, b1-preliminary-mock-test/  and  sitemap fragment in scripts/b1_sitemap.xml
"""
import html, os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import b1_data as D

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://wafflebrain.com'
esc = html.escape
CSP = ("default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self'; font-src 'self'; "
       "img-src 'self' data:; connect-src 'self' https://cloudflareinsights.com; manifest-src 'self'; worker-src 'self'; "
       "object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests")
ACK_IMG = "This independent practice resource uses original AI-generated illustrative images. It is not affiliated with or endorsed by Cambridge University Press &amp; Assessment."
ACK_TXT = "Independent Cambridge-style practice material written for WaffleBrain. It is not affiliated with or endorsed by Cambridge University Press &amp; Assessment, and it is not official exam material."
THEME_SVG = open(os.path.join(ROOT, 'cambridge', 'b2-first-speaking-part-2', 'index.html'), encoding='utf8').read()
THEME_SVG = THEME_SVG[THEME_SVG.index('id="theme-toggle"'):]
THEME_SVG = THEME_SVG[THEME_SVG.index('<svg'):THEME_SVG.index('</svg>') + 6]

PATH = {'hub': '/cambridge/b1-preliminary/', 'p1': '/cambridge/b1-preliminary-speaking-part-1/', 'p2': '/cambridge/b1-preliminary-speaking-part-2/',
        'p3': '/cambridge/b1-preliminary-speaking-part-3/', 'p4': '/cambridge/b1-preliminary-speaking-part-4/', 'mock': '/cambridge/b1-preliminary-mock-test/'}
PHOTO = {p['id']: p for p in D.PHOTOS}
P1 = {x['id']: x for x in D.P1}; P3 = {x['id']: x for x in D.P3}; P4 = {x['id']: x for x in D.P4}


def img(p, large=False):
    return '/images/cambridge/cambridge-b1-t%02d%s.webp' % (p['n'], '-large' if large else '')


def parts_row(cur):
    items = [('p1', 'Part 1 interview'), ('p2', 'Part 2 photograph'), ('p3', 'Part 3 discussion task'), ('p4', 'Part 4 conversation'), ('mock', 'Mock test')]
    return '<nav class="parts-row" aria-label="Speaking parts">' + ''.join(
        '<a href="%s"%s>%s</a>' % (PATH[k], ' aria-current="page"' if k == cur else '', t) for k, t in items) + '</nav>\n'


def head(title, desc, key, extra_ld=None):
    url = SITE + PATH[key]
    crumbs = [('WaffleBrain', SITE + '/'), ('Cambridge practice', SITE + '/cambridge/')]
    if key != 'hub':
        crumbs.append(('B1 Preliminary', SITE + PATH['hub']))
    names = {'hub': 'B1 Preliminary', 'p1': 'Speaking Part 1', 'p2': 'Speaking Part 2', 'p3': 'Speaking Part 3', 'p4': 'Speaking Part 4', 'mock': 'Mock test'}
    if key != 'hub':
        crumbs.append((names[key], url))
    else:
        crumbs[-1] = ('B1 Preliminary', url) if False else crumbs[-1]
        crumbs.append(('B1 Preliminary', url))
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': u} for i, (n, u) in enumerate(crumbs)]},
        {'@type': 'LearningResource', 'name': title, 'description': desc, 'url': url, 'inLanguage': 'en', 'isAccessibleForFree': True,
         'learningResourceType': 'Speaking activity', 'educationalUse': 'Speaking practice', 'teaches': 'Spoken English', 'educationalLevel': 'B1',
         'audience': {'@type': 'EducationalAudience', 'educationalRole': ['teacher', 'student']}}]}
    return f'''<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="{CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="WaffleBrain">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:image" content="{SITE}/images/cambridge/og-cambridge.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Documentary-style photographs of people used for Cambridge-style speaking practice">
<meta name="twitter:title" content="{esc(title)}">
<meta name="twitter:description" content="{esc(desc)}">
<meta name="twitter:image" content="{SITE}/images/cambridge/og-cambridge.jpg">
<meta property="og:locale" content="en_GB">
<meta name="twitter:card" content="summary_large_image">
<script src="/analytics.js"></script>
<script type="application/ld+json">
{json.dumps(ld, indent=2, ensure_ascii=False)}
</script>
<link rel="preload" href="/fonts/fraunces-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/plus-jakarta-sans-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/fonts/fonts.css">
<script src="/theme.js"></script>
<link rel="stylesheet" href="/cambridge/cambridge.css">
<link rel="icon" href="/images/favicon.ico">
<link rel="apple-touch-icon" href="/images/apple-touch-icon.png">
<meta name="theme-color" content="#0E2347">
</head>
<body class="cam" data-exam="b1-preliminary">
<header class="cam-top">
  <a class="cam-logo" href="/" aria-label="WaffleBrain home"><span class="logo-img" role="img" aria-label="WaffleBrain"></span></a>
  <nav class="cam-nav" aria-label="Main">
    <a href="/cambridge/">Cambridge practice</a>
    <a href="/cambridge/guides/">Guides</a>
    <a href="/">WaffleBrain app</a>
    <a href="/student.html">Student Mode</a>
  </nav>
  <button type="button" class="theme-btn" id="theme-toggle" aria-pressed="false" aria-label="Light theme" title="Switch between dark and light theme">{THEME_SVG}</button>
</header>
<main class="cam-main">
'''


MORE = '''<section class="more" aria-labelledby="more-h">
  <h2 id="more-h">More free speaking activities from WaffleBrain</h2>
  <ul class="more-cards">
    <li><a href="/"><strong>Open WaffleBrain (free)</strong><span>Teacher view: General English, Business, Kids, Travel, Debate and Conversation Club.</span></a></li>
    <li><a href="/student.html"><strong>Student Mode (free, no sign-in)</strong><span>Share one link and your student opens the same activities on their own device.</span></a></li>
    <li><a href="/cambridge/"><strong>B2 First and C1 Advanced practice</strong><span>The next levels: photograph tasks, discussion tasks and mock tests.</span></a></li>
  </ul>
</section>
'''

LIGHTBOX = '''<dialog class="lightbox" id="lightbox" aria-label="Enlarged photograph">
  <form method="dialog"><button class="lb-close" aria-label="Close enlarged photograph">&#10005;</button></form>
  <img id="lightbox-img" alt="">
</dialog>
'''
KEYS = '''<dialog class="keysbox" id="keysbox" aria-labelledby="keys-h">
  <h2 id="keys-h">Keyboard shortcuts</h2>
  <p>Single letters only; Space and the arrow keys are not used on this page.</p>
  <dl><dt><kbd>T</kbd></dt><dd>Start or pause the timer</dd><dt><kbd>R</kbd></dt><dd>Reset the timer</dd><dt><kbd>G</kbd></dt><dd>Switch Guided / Exam practice</dd><dt><kbd>P</kbd></dt><dd>Show or hide the extra prompt</dd><dt><kbd>F</kbd></dt><dd>Present full screen</dd><dt><kbd>Esc</kbd></dt><dd>Leave full screen or close a box</dd><dt><kbd>?</kbd></dt><dd>This list</dd></dl>
  <p><label><input type="checkbox" id="keys-off"> Turn shortcuts off (until you reload)</label></p>
  <form method="dialog"><button class="btn primary">Close</button></form>
</dialog>
'''


def foot(ack=ACK_TXT):
    return f'''</main>
<footer class="cam-foot">
  <p class="ack">{ack}</p>
  <p><a href="/">WaffleBrain</a> &middot; <a href="/cambridge/">Cambridge practice</a> &middot; <a href="/cambridge/guides/">Guides</a> &middot; <a href="/privacy.html">Privacy</a></p>
</footer>

{LIGHTBOX}{KEYS}<script src="/cambridge/cambridge.js"></script>
</body>
</html>
'''


def modebar(note):
    return f'''<div class="modebar">
  <div class="seg" role="group" aria-label="Practice mode">
    <button type="button" class="seg-btn" data-mode="exam" aria-pressed="true">Exam practice</button>
    <button type="button" class="seg-btn" data-mode="guided" aria-pressed="false">Guided practice</button>
  </div>
  <p class="modebar-note">{note}</p>
</div>
'''


def lang_html(d):
    return '<div class="expr">' + ''.join('<div class="expr-group"><h4>%s</h4><ul>%s</ul></div>' % (esc(k), ''.join('<li>%s</li>' % esc(x) for x in v)) for k, v in d.items()) + '</div>'


def ul(items):
    return '<ul>' + ''.join('<li>%s</li>' % esc(x) for x in items) + '</ul>'


def task(tid, eyebrow, title, say, stage_top, timer, reveal_label, reveal_text, guided, teacher=''):
    """timer = (long_secs, long_label, short_secs, short_label, mode_label_long, mode_label_short)"""
    ls, ll, ss, sl, ml, ms = timer
    return f'''<article class="task" id="{tid}" data-task="{tid}" data-long-secs="{ls}" data-partner-secs="{ss}" data-label-long="{esc(ml)}" data-label-partner="{esc(ms)}">
  <header class="task-head">
    <p class="eyebrow">{esc(eyebrow)}</p>
    <h2>{esc(title)}</h2>
  </header>
  <p class="instruction"><span class="label">Teacher can say</span> {esc(say)}</p>

  <div class="stage" data-stage>
{stage_top}
    <div class="timer" data-timer>
      <div class="timer-read"><span class="timer-time" data-time>{ls // 60}:{ls % 60:02d}</span><span class="timer-mode" data-mode-label>{esc(ml)}</span></div>
      <div class="timer-bar" aria-hidden="true"><span data-bar></span></div>
      <div class="timer-controls">
        <div class="seg" role="group" aria-label="Timer length">
          <button type="button" class="seg-btn" data-preset="long" aria-pressed="true">{esc(ll)}</button>
          <button type="button" class="seg-btn" data-preset="partner" aria-pressed="false">{esc(sl)}</button>
        </div>
        <button type="button" class="btn primary" data-act="start">Start</button>
        <button type="button" class="btn" data-act="reset">Reset</button>
      </div>
      <p class="timer-status" role="status" aria-live="polite" data-status></p>
      <p class="timer-hint" data-hint hidden>Keep going: add one more detail or reason.</p>
    </div>

    <div class="partner">
      <button type="button" class="btn" data-act="reveal" aria-expanded="false">{esc(reveal_label)}</button>
      <p class="partner-q" data-partner hidden>{reveal_text}</p>
    </div>

    <div class="stage-tools">
      <button type="button" class="btn" data-act="present">Present full screen</button>
      <button type="button" class="btn" data-act="copylink">Copy student link</button>
      <button type="button" class="btn ghost" data-act="keys">Shortcuts</button>
    </div>
    <p class="small tool-note">Students can open the copied link on their own phone: no sign-up.</p>
  </div>

  <section class="guided" data-guided aria-label="Guided practice support: {esc(title)}">
    <h3>Guided practice <span class="guided-note">Optional support, separate from the exam view</span></h3>
{guided}
{('<div data-teacher>' + teacher + '</div>') if teacher else ''}
  </section>
</article>
'''


# ---------- Part 2 ----------
def photo_stage(p, uid=''):
    return f'''    <div class="q-strip">
      <p class="q-intro">Describe the photograph.</p>
      <p class="q-one">{esc(p['line'])} Say what you can see.</p>
    </div>
    <ul class="photos photos-1">
      <li class="photo">
        <button type="button" class="photo-btn" data-large="{img(p, True)}" data-alt="{esc(p['alt'])}" aria-label="Enlarge the photograph: {esc(p['title'])}">
          <img src="{img(p)}" width="1200" height="800" alt="{esc(p['alt'])}" decoding="async"{' loading="lazy"' if p['n'] > 2 else ''}>
        </button>
      </li>
    </ul>
    <p class="photo-ack">AI-generated illustrations for speaking practice.</p>'''


def p2_task(p, tid=None, eyebrow=None):
    tid = tid or p['id']
    guided = (f'''    <details><summary>What you can say</summary>{ul(p['say'])}</details>
    <details><summary>Useful expressions</summary>{lang_html(D.USEFUL_LANGUAGE)}</details>
    <details><summary>Vocabulary</summary><p class="vocab">{' &middot; '.join(esc(v) for v in p['vocab'])}</p></details>
    <details><summary>If you run out of ideas</summary>{ul(D.BACKUP)}</details>''')
    teacher = f'''    <details><summary>Teacher guidance</summary>{ul(p['notes'] + ['In the exam, a B1 photograph is described, not compared, and candidates keep to what they can see.'])}</details>
    <details><summary>Model answer</summary><p class="model">{esc(p['model'])}</p><p class="small">About {len(p['model'].split())} words. Written from the photograph above, so it describes only what is visible.</p></details>'''
    return task(tid, eyebrow or 'Photograph %d of %d' % (p['n'], len(D.PHOTOS)), p['title'],
                'Look at the photograph. Describe it for about one minute: say what you can see.',
                photo_stage(p), (60, '1:00 long turn', 30, '0:30 shorter practice', 'Long turn', 'Shorter practice'),
                'Back-up prompts', '<strong>If you stop early, say more about:</strong> the people &middot; the place &middot; the other things you can see.',
                guided, teacher)


def build_p2():
    cards = ''.join('<li><a href="#%s"><img src="%s" width="1200" height="800" alt="" loading="lazy"><span class="card-text"><strong>Photograph %d: %s</strong><span>%s</span></span></a></li>' % (p['id'], img(p), p['n'], esc(p['title']), esc(p['theme'])) for p in D.PHOTOS)
    h = head('B1 Preliminary Speaking Part 2 Photograph Practice | WaffleBrain',
             'Free Cambridge-style B1 Preliminary Speaking Part 2 practice: describe one photograph for a minute. 14 photographs, timer, back-up prompts and model answers.', 'p2')
    h += f'''<nav class="crumbs" aria-label="Breadcrumb"><a href="/">WaffleBrain</a> / <a href="/cambridge/">Cambridge practice</a> / <a href="{PATH['hub']}">B1 Preliminary</a> / Part 2</nav>
{parts_row('p2')}<h1>B1 Preliminary Speaking Part 2: photograph practice</h1>
<p class="lede">Practise the B1 Preliminary Speaking Part 2 long turn: one colour photograph, about one minute, describe what you can see. Use Exam Practice for a clean, timed task or Guided Practice for useful language, vocabulary and teacher notes.</p>
{modebar('<strong>Exam practice</strong>: photograph, instruction and timer only. <strong>Guided practice</strong>: the same task with what you can say, expressions, vocabulary and teacher guidance underneath.')}
<section class="how" aria-labelledby="how-h">
  <h2 id="how-h">How Part 2 works</h2>
  <ul><li>In the real exam, each candidate is given one colour photograph and talks about it on their own for about one minute. The examiner gives a short instruction, then each candidate describes their own photograph.</li><li>At B1 you describe: the people, the place and the things you can see. You do not need to compare photographs or guess a story about the people.</li><li>If you stop early, the examiner can ask you to say more about the people, the place or the other things in the photograph.</li></ul>
  <p class="small">These are Cambridge-style tasks written for practice. Exact wording and timing in the real exam may differ.</p>
  <p class="small">Next: <a href="{PATH['p3']}">Part 3 discussion task</a>.</p>
</section>

<section class="tasks" aria-labelledby="tasks-h">
  <h2 id="tasks-h">Photographs</h2>
  <ul class="task-cards">{cards}</ul>
</section>

<div class="tasks-wrap">
''' + '\n'.join(p2_task(p) for p in D.PHOTOS) + '''
</div>

<p class="small">Want the interview and conversation questions as text? See <a href="''' + PATH['p1'] + '''">Part 1</a> and <a href="''' + PATH['p4'] + '''">Part 4</a>.</p>
''' + MORE + foot(ACK_IMG)
    return h


# ---------- Part 1 ----------
def p1_task(x, tid=None, eyebrow=None):
    tid = tid or x['id']
    stage = '    <ol class="qlist">' + ''.join('<li>%s</li>' % esc(q) for q in x['qs']) + '</ol>'
    guided = f'''    <details><summary>Tips for this part</summary>{ul(D.P1_TIPS)}</details>
    <details><summary>Useful language</summary>{lang_html(D.P1_LANG)}</details>'''
    return task(tid, eyebrow or 'Interview theme', x['label'],
                'I am going to ask you some questions about yourself. (Ask two or three questions from the list, then follow up with Why? or Can you tell me more?)',
                '    <div class="q-strip"><p class="q-intro">Interview questions: ' + esc(x['label']) + '</p></div>\n' + stage,
                (120, '2:00 whole interview', 30, '0:30 one answer', 'Interview', 'One answer'),
                'Follow-up prompts', 'Why? &middot; Can you tell me more? &middot; What about last time? &middot; What do you think you will do next time?', guided)


def build_p1():
    h = head('B1 Preliminary Speaking Part 1 Interview Questions | WaffleBrain',
             'Free Cambridge-style B1 Preliminary Speaking Part 1 interview practice: 36 personal questions in six themes with a timer, tips and useful language.', 'p1')
    h += f'''<nav class="crumbs" aria-label="Breadcrumb"><a href="/">WaffleBrain</a> / <a href="/cambridge/">Cambridge practice</a> / <a href="{PATH['hub']}">B1 Preliminary</a> / Part 1</nav>
{parts_row('p1')}<h1>B1 Preliminary Speaking Part 1: interview practice</h1>
<p class="lede">Practise the B1 Preliminary Speaking Part 1 interview: short personal questions about home, daily life, free time and plans. Choose a theme, start the timer and answer in full sentences.</p>
{modebar('<strong>Exam practice</strong>: questions and timer only. <strong>Guided practice</strong>: tips and useful language underneath.')}
<section class="how" aria-labelledby="how-h">
  <h2 id="how-h">How Part 1 works</h2>
  <ul><li>In the real exam, the examiner asks each candidate a few questions about themselves. The interview lasts about two minutes in total.</li><li>Answer clearly: a short sentence and then a reason or example is enough.</li><li>The questions here are ours. They cover the kinds of topics B1 candidates talk about: home, school or work, free time, food, travel and plans.</li></ul>
  <p class="small">These are Cambridge-style tasks written for practice. Exact wording and timing in the real exam may differ.</p>
  <p class="small">Next: <a href="{PATH['p2']}">Part 2 photographs</a>.</p>
</section>
<div class="tasks-wrap">
''' + '\n'.join(p1_task(x, eyebrow='Theme %d of %d' % (i + 1, len(D.P1))) for i, x in enumerate(D.P1)) + '''
</div>
''' + MORE + foot()
    return h


# ---------- Part 3 ----------
def p3_stage(x):
    opts = ''.join('<li>%s</li>' % esc(o) for o in x['options'])
    return f'''    <div class="q-strip">
      <p class="q-intro">{esc(x['setting'])}</p>
      <p class="q-one">{esc(x['q'])}</p>
    </div>
    <ul class="opts" aria-label="Ideas to talk about">{opts}</ul>
    <p class="photo-ack">Talk about each idea, then decide together.</p>'''


def p3_task(x, tid=None, eyebrow=None):
    tid = tid or x['id']
    guided = f'''    <details><summary>Useful language</summary>{lang_html(D.P3_LANG)}</details>
    <details><summary>If you run out of ideas</summary>{ul(['Say why an idea is good and one problem with it.', 'Ask your partner: What do you think about the second idea?', 'Think about the cost, the time and who it is for.'])}</details>'''
    teacher = '''    <details><summary>Teacher guidance</summary>''' + ul(['Listen for turn-taking: students should ask each other questions, not give two separate speeches.', 'Both students should talk about at least three of the ideas before they decide.', 'There is no correct answer; the decision only needs a reason.']) + '''</details>'''
    return task(tid, eyebrow or 'Discussion task', x['title'],
                'I am going to describe a situation. Talk together about the ideas. (Read the situation and question aloud, then let the students talk to each other.)',
                p3_stage(x), (120, '2:00 discussion', 60, '1:00 decision', 'Discussion', 'Decision'),
                'Decision question', esc(x['decide']), guided, teacher)


def build_p3():
    h = head('B1 Preliminary Speaking Part 3 Discussion Task Practice | WaffleBrain',
             'Free Cambridge-style B1 Preliminary Speaking Part 3 practice: eight discussion tasks where two students talk together and decide. Timer, language and teacher notes.', 'p3')
    h += f'''<nav class="crumbs" aria-label="Breadcrumb"><a href="/">WaffleBrain</a> / <a href="/cambridge/">Cambridge practice</a> / <a href="{PATH['hub']}">B1 Preliminary</a> / Part 3</nav>
{parts_row('p3')}<h1>B1 Preliminary Speaking Part 3: discussion task practice</h1>
<p class="lede">Practise the B1 Preliminary Speaking Part 3 discussion task: two students talk to each other about a situation, share ideas, ask each other questions and decide together.</p>
{modebar('<strong>Exam practice</strong>: situation, ideas and timer only. <strong>Guided practice</strong>: useful language and ideas underneath.')}
<section class="how" aria-labelledby="how-h">
  <h2 id="how-h">How Part 3 works</h2>
  <ul><li>In the real exam, the two candidates are given a picture-based task and talk together about it. The examiner listens and does not join in.</li><li>Talk about the ideas, ask your partner what they think, and reach a decision together.</li><li><strong>About these tasks:</strong> the real exam uses a picture with the ideas drawn on it. WaffleBrain tasks show the ideas as short text cards instead, so you practise the same speaking skills with our own material.</li></ul>
  <p class="small">These are Cambridge-style tasks written for practice. Exact wording and timing in the real exam may differ.</p>
  <p class="small">Next: <a href="{PATH['p4']}">Part 4 conversation</a>.</p>
</section>
<div class="tasks-wrap">
''' + '\n'.join(p3_task(x, eyebrow='Task %d of %d' % (i + 1, len(D.P3))) for i, x in enumerate(D.P3)) + '''
</div>
''' + MORE + foot()
    return h


# ---------- Part 4 ----------
def p4_task(x, tid=None, eyebrow=None):
    tid = tid or x['id']
    stage = '    <ol class="qlist">' + ''.join('<li>%s</li>' % esc(q) for q in x['qs']) + '</ol>'
    guided = f'''    <details><summary>Tips for this part</summary>{ul(D.P4_TIPS)}</details>
    <details><summary>Useful language</summary>{lang_html(D.P4_LANG)}</details>'''
    return task(tid, eyebrow or 'Conversation topic', x['label'],
                'Now we are going to talk about something different. (Ask the questions one at a time to both students and let them react.)',
                '    <div class="q-strip"><p class="q-intro">Conversation questions: ' + esc(x['label']) + '</p></div>\n' + stage,
                (180, '3:00 conversation', 30, '0:30 one answer', 'Conversation', 'One answer'),
                'Follow-up prompts', 'Why? &middot; What about you? &middot; Do you agree? &middot; Can you give an example?', guided)


def build_p4():
    h = head('B1 Preliminary Speaking Part 4 Conversation Questions | WaffleBrain',
             'Free Cambridge-style B1 Preliminary Speaking Part 4 practice: eight conversation topics with questions, a three-minute timer, tips and useful language.', 'p4')
    h += f'''<nav class="crumbs" aria-label="Breadcrumb"><a href="/">WaffleBrain</a> / <a href="/cambridge/">Cambridge practice</a> / <a href="{PATH['hub']}">B1 Preliminary</a> / Part 4</nav>
{parts_row('p4')}<h1>B1 Preliminary Speaking Part 4: conversation practice</h1>
<p class="lede">Practise the B1 Preliminary Speaking Part 4 general conversation: talk about your likes, dislikes, habits and opinions on a topic. Choose a topic, start the timer and keep the conversation going.</p>
{modebar('<strong>Exam practice</strong>: questions and timer only. <strong>Guided practice</strong>: tips and useful language underneath.')}
<section class="how" aria-labelledby="how-h">
  <h2 id="how-h">How Part 4 works</h2>
  <ul><li>In the real exam, the examiner asks the candidates questions and they have a general conversation. This part lasts about three minutes.</li><li>Give your opinion and a reason, listen to your partner and respond to what they say.</li><li>The topics here are ours: weekends, food, travel, technology, health, shopping, celebrations and places.</li></ul>
  <p class="small">These are Cambridge-style tasks written for practice. Exact wording and timing in the real exam may differ.</p>
  <p class="small">Next: the <a href="{PATH['mock']}">B1 Preliminary mock speaking test</a>.</p>
</section>
<div class="tasks-wrap">
''' + '\n'.join(p4_task(x, eyebrow='Topic %d of %d' % (i + 1, len(D.P4))) for i, x in enumerate(D.P4)) + '''
</div>
''' + MORE + foot()
    return h


# ---------- Mock ----------
def build_mock():
    nav = ''.join('<li><a href="#mock-%d">Mock test %d</a></li>' % (i + 1, i + 1) for i in range(len(D.MOCKS)))
    secs = []
    for i, (a, b, c, d) in enumerate(D.MOCKS):
        n = i + 1
        parts = [p1_task(P1[a], 'm%d-p1' % n, 'Mock %d · Part 1 of 4' % n),
                 p2_task(PHOTO[b], 'm%d-p2' % n, 'Mock %d · Part 2 of 4' % n),
                 p3_task(P3[c], 'm%d-p3' % n, 'Mock %d · Part 3 of 4' % n),
                 p4_task(P4[d], 'm%d-p4' % n, 'Mock %d · Part 4 of 4' % n)]
        secs.append(f'<section class="mock" id="mock-{n}" aria-labelledby="mock-{n}-h"><h2 id="mock-{n}-h">Mock test {n}</h2>'
                    f'<p class="small">Four parts in order: Part 1 interview ({esc(P1[a]["label"])}), Part 2 photograph ({esc(PHOTO[b]["title"])}), Part 3 discussion ({esc(P3[c]["title"])}), Part 4 conversation ({esc(P4[d]["label"])}). About 10 to 12 minutes for a pair of students.</p>'
                    + '\n'.join(parts) + '</section>')
    h = head('B1 Preliminary Mock Speaking Test | WaffleBrain',
             'Free Cambridge-style B1 Preliminary mock speaking test: six full tests, each with an interview, a photograph, a discussion task and a conversation, with timers.', 'mock')
    h += f'''<nav class="crumbs" aria-label="Breadcrumb"><a href="/">WaffleBrain</a> / <a href="/cambridge/">Cambridge practice</a> / <a href="{PATH['hub']}">B1 Preliminary</a> / Mock test</nav>
{parts_row('mock')}<h1>B1 Preliminary mock speaking test</h1>
<p class="lede">Practise all four parts of a B1 Preliminary-style speaking test in order, with a timer for each part. Choose a mock test, then work through Part 1 to Part 4. Best for two students and a teacher; one student can also practise alone.</p>
{modebar('<strong>Exam practice</strong>: tasks and timers only. <strong>Guided practice</strong>: language and teacher notes underneath.')}
<section class="how" aria-labelledby="how-h">
  <h2 id="how-h">How to use a mock test</h2>
  <ul><li>Part 1 (about 2 minutes): the teacher asks each student a few personal questions.</li><li>Part 2 (about 3 minutes): each student describes a photograph for about a minute. Use the photograph in the task for one student and a different photograph from <a href="{PATH['p2']}">Part 2 practice</a> for the other.</li><li>Part 3 (about 3 minutes): the two students discuss the situation and decide together.</li><li>Part 4 (about 3 minutes): general conversation with the teacher and each other.</li></ul>
  <p class="small">The real exam takes 10 to 12 minutes for a pair of candidates. This is practice: the timings can be changed with the timer buttons. These are Cambridge-style tasks written for practice.</p>
  <ul class="mock-nav">{nav}</ul>
</section>
''' + '\n'.join(secs) + '\n' + MORE + foot(ACK_IMG)
    return h


# ---------- Hub ----------
def build_hub():
    h = head('B1 Preliminary Speaking Practice and Mock Tests | WaffleBrain',
             'Free Cambridge-style B1 Preliminary speaking pathway: interview questions, 14 photographs, discussion tasks, conversation topics and six mock tests. No sign-in.', 'hub')
    cards = [
        ('p1', 'Part 1: Interview', '36 personal questions in six themes with a two-minute timer.'),
        ('p2', 'Part 2: Photograph', '14 photographs. Describe what you can see for about a minute.'),
        ('p3', 'Part 3: Discussion task', 'Eight tasks where two students talk together and decide.'),
        ('p4', 'Part 4: Conversation', 'Eight topics for a general conversation, with a three-minute timer.'),
        ('mock', 'Mock speaking test', 'Six full tests: all four parts in order, with timers.')]
    h += f'''<nav class="crumbs" aria-label="Breadcrumb"><a href="/">WaffleBrain</a> / <a href="/cambridge/">Cambridge practice</a> / B1 Preliminary</nav>
<h1>B1 Preliminary speaking practice (free)</h1>
<p class="lede">A free, complete speaking pathway for B1 Preliminary-style practice (also called PET): interview questions, photographs, discussion tasks, conversation topics and full mock tests. No sign-in. Works on a phone, a tablet or a classroom screen.</p>
<ul class="exam-cards hub-b1">
''' + ''.join('<li class="exam-card"><a href="%s"><span class="card-text"><strong>%s</strong><span>%s</span></span></a></li>' % (PATH[k], esc(t), esc(s)) for k, t, s in cards) + f'''
</ul>
<section class="how" aria-labelledby="how-h">
  <h2 id="how-h">What is in a B1 Preliminary speaking test?</h2>
  <ul><li><strong>Part 1</strong> (about 2 minutes): the examiner asks each candidate personal questions.</li><li><strong>Part 2</strong> (about 3 minutes): each candidate describes a colour photograph for about one minute.</li><li><strong>Part 3</strong> (about 4 minutes): the two candidates discuss a situation together and decide.</li><li><strong>Part 4</strong> (about 3 minutes): a general conversation about likes, dislikes, habits and opinions.</li></ul>
  <p class="small">The whole test takes about 10 to 12 minutes for a pair of candidates. Exact wording and timing in the real exam may differ.</p>
  <p class="small">Ready for the next level? Try <a href="/cambridge/">B2 First and C1 Advanced practice</a>.</p>
</section>
''' + MORE + foot(ACK_IMG)
    return h


def write(rel, s):
    full = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    open(full, 'w', encoding='utf8', newline='\n').write(s)


if __name__ == '__main__':
    write('cambridge/b1-preliminary/index.html', build_hub())
    write('cambridge/b1-preliminary-speaking-part-1/index.html', build_p1())
    write('cambridge/b1-preliminary-speaking-part-2/index.html', build_p2())
    write('cambridge/b1-preliminary-speaking-part-3/index.html', build_p3())
    write('cambridge/b1-preliminary-speaking-part-4/index.html', build_p4())
    write('cambridge/b1-preliminary-mock-test/index.html', build_mock())
    write('scripts/b1_sitemap.xml', ''.join('  <url><loc>%s%s</loc></url>\n' % (SITE, v) for v in PATH.values()))
    print('B1 pages written')
