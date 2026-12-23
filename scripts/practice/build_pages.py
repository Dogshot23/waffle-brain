# Generates the static HTML pages for cambridge/practice/ (Part 1 interview, Part 4 discussion, mock test).
# Run from the repository root:  python scripts/practice/build_pages.py
# Data (cambridge/practice/data/*.json) is edited directly; the pages are never hand-edited.
import os
ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "cambridge", "practice")
SITE = "https://wafflebrain.com"
CSP = ("default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self'; font-src 'self'; "
       "img-src 'self' data:; connect-src 'self' https://cloudflareinsights.com; manifest-src 'self'; worker-src 'self'; "
       "object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests")
ACK_TEXT = "Independent Cambridge-style practice material written for WaffleBrain. It is not affiliated with or endorsed by Cambridge University Press &amp; Assessment, and it is not official exam material."
ACK_IMG = "This independent practice resource uses original AI-generated illustrative images. It is not affiliated with or endorsed by Cambridge University Press &amp; Assessment."
THEME_SVG = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="4" fill="currentColor"/><path d="M10 1.5v2.2M10 16.3v2.2M1.5 10h2.2M16.3 10h2.2M4 4l1.5 1.5M14.5 14.5L16 16M16 4l-1.5 1.5M5.5 14.5L4 16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'

def nav(cur):
    items = [("/cambridge/", "Cambridge practice", "hub"), ("/cambridge/guides/", "Guides", "g"), ("/", "WaffleBrain app", "app"), ("/student.html", "Student Mode", "student")]
    return "".join('<a href="%s"%s>%s</a>' % (h, ' aria-current="page"' if k == cur else "", t) for h, t, k in items)

def partnav(cur):
    """The row of Cambridge speaking parts shown on every practice page (same links on the Part 2 and Part 3 pages)."""
    items = [("/cambridge/practice/interview/", "Part 1 interview", "interview"), ("/cambridge/b2-first-speaking-part-2/", "Part 2 long turn", "p2"),
             ("/cambridge/b2-first-speaking-part-3/", "Part 3 collaborative task", "p3"), ("/cambridge/practice/discussion/", "Part 4 discussion", "discussion"),
             ("/cambridge/practice/mock/", "Mock test", "mock")]
    return '<nav class="parts-row" aria-label="Speaking parts">' + "".join('<a href="%s"%s>%s</a>' % (h, ' aria-current="page"' if k == cur else "", t) for h, t, k in items) + '</nav>\n'

PATHS = {"interview": "/cambridge/practice/interview/", "discussion": "/cambridge/practice/discussion/", "mock": "/cambridge/practice/mock/"}

def head(title, desc, cur, scripts_css=""):
    return f'''<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="{CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>{title} | WaffleBrain</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{SITE}{PATHS[cur]}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="WaffleBrain">
<meta property="og:locale" content="en_GB">
<meta property="og:url" content="{SITE}{PATHS[cur]}">
<meta property="og:title" content="{title} | WaffleBrain">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="{SITE}/images/cambridge/og-cambridge.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="WaffleBrain Cambridge-style speaking practice">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{title} | WaffleBrain">
<meta name="twitter:description" content="{desc}">
<meta name="twitter:image" content="{SITE}/images/cambridge/og-cambridge.jpg">
<script src="/analytics.js"></script>
<link rel="preload" href="/fonts/fraunces-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/plus-jakarta-sans-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/fonts/fonts.css">
<script src="/theme.js"></script>
<link rel="stylesheet" href="/cambridge/cambridge.css">
<link rel="stylesheet" href="/cambridge/practice/practice.css">
<link rel="icon" href="/images/favicon.ico">
<meta name="theme-color" content="#0E2347">
</head>
<body class="cam" data-mode="exam" data-level="b2"{scripts_css}>
<header class="cam-top">
  <a class="cam-logo" href="/" aria-label="WaffleBrain home"><span class="logo-img" role="img" aria-label="WaffleBrain"></span></a>
  <nav class="cam-nav" aria-label="Main">{nav(cur)}</nav>
  <button type="button" class="theme-btn" id="theme-toggle" aria-pressed="false" aria-label="Light theme" title="Switch between dark and light theme">{THEME_SVG}</button>
</header>
<main class="cam-main">
'''

def foot(js, ack=ACK_TEXT):
    return f'''</main>
<footer class="cam-foot">
  <p class="ack">{ack}</p>
  <p><a href="/">WaffleBrain</a> &middot; <a href="/cambridge/">Cambridge practice</a> &middot; <a href="/cambridge/guides/">Guides</a> &middot; <a href="/privacy.html">Privacy</a></p>
</footer>
{"".join('<script src="%s"></script>' % s for s in js)}
</body>
</html>
'''

def samples(part):
    """Static, crawlable sample questions (first question of every theme, both levels). The practice tool itself draws from the full bank."""
    import json, html
    q = json.load(open(os.path.join(ROOT, "data", "questions.json"), encoding="utf8"))
    key = "p1" if part == 1 else "p4"
    out = ['<section class="not-in-present" aria-labelledby="s-h"><h2 id="s-h">Sample questions</h2><p class="small">A few of the practice questions, so you can see the level. Use the practice tool above for the full set, with timers and follow-up prompts.</p>']
    for lv, name in (("b2", "B2 First"), ("c1", "C1 Advanced")):
        out.append("<h3>%s</h3><ul>" % name)
        for t in q["themes"]:
            out.append("<li><strong>%s:</strong> %s</li>" % (html.escape(t["label"]), html.escape(t[lv][key][0])))
        out.append("</ul>")
    out.append("</section>\n")
    return "".join(out)

def question_page(part):
    p1 = part == 1
    name = "Speaking Part 1: interview questions" if p1 else "Speaking Part 4: discussion questions"
    cur = "interview" if p1 else "discussion"
    desc = ("Cambridge-style Part 1 interview practice for B2 First and C1 Advanced: personal questions, candidate roles, timers and language support." if p1
            else "Cambridge-style Part 4 discussion practice for B2 First and C1 Advanced: discussion questions, some linked to Part 3 tasks, with timers and language support.")
    ex = ("Part 1 is a short interview. The examiner asks each candidate a few questions about themselves: home, studies or work, free time and plans. Answers are short but developed: a reason or an example, not one word. About 2 minutes." if p1 else
          "Part 4 is a discussion between the two candidates and the examiner, linked to the topic of Part 3. It lasts 4 minutes at B2 First and 5 minutes at C1 Advanced. The questions ask for opinions, reasons and comparisons, so give your view and listen to your partner.")
    h = head(name, desc, cur)
    h += f'''<nav class="crumbs" aria-label="Breadcrumb"><a href="/">WaffleBrain</a> / <a href="/cambridge/">Cambridge practice</a> / Part {part}</nav>
{partnav(cur)}<h1>Cambridge-style Speaking Part {part}: {"interview" if p1 else "discussion"} practice</h1>
<div class="toolbar">
<div class="modebar">
  <div class="seg" role="group" aria-label="Exam level">
    <button type="button" class="seg-btn" data-level="b2" aria-pressed="true">B2 First</button>
    <button type="button" class="seg-btn" data-level="c1" aria-pressed="false">C1 Advanced</button>
  </div>
  <div class="seg" role="group" aria-label="Practice mode">
    <button type="button" class="seg-btn" data-mode="exam" aria-pressed="true">Exam practice</button>
    <button type="button" class="seg-btn" data-mode="guided" aria-pressed="false">Guided practice</button>
  </div>
</div>
<div class="lab-controls" data-teacher>
  <label for="topic-select">{"Theme" if p1 else "Theme or Part 3 task"} <select id="topic-select"></select></label>
  <label for="timer-kind">Timer <select id="timer-kind"><option value="part" selected>Part timer (exam length)</option><option value="answer">Answer timer</option></select></label>
  <label id="secs-wrap" for="secs-select" hidden>Per answer <select id="secs-select"></select></label>
  <button type="button" class="btn ghost" id="sound-btn" aria-pressed="false">Sound: off</button>
</div>
</div>
<div class="lab-controls" data-teacher>
  <label for="name-a">Candidate A <input class="field" id="name-a" type="text" maxlength="24" placeholder="Candidate A"></label>
  <label for="name-b">Candidate B <input class="field" id="name-b" type="text" maxlength="24" placeholder="Candidate B"></label>
</div>

<div class="present-host">
<section class="present-wrap" id="stage" aria-labelledby="stage-h">
  <header>
    <p class="eyebrow" id="eyebrow">Practice</p>
    <h2 id="stage-h">{"Interview question" if p1 else "Discussion question"}</h2>
  </header>
  <div class="timer" id="timer" data-timer>
    <div class="timer-read"><span class="timer-time" id="time" aria-hidden="true">0:00</span><span class="timer-mode" id="phase-label">Ready</span></div>
    <div class="timer-bar" aria-hidden="true"><span id="bar"></span></div>
    <div class="timer-controls" role="group" aria-label="Timer">
      <button type="button" class="btn primary" id="start-btn">Start timer</button>
      <button type="button" class="btn" id="pause-btn" disabled>Pause</button>
      <button type="button" class="btn" id="reset-btn">Reset timer</button>
      <button type="button" class="btn" id="present-btn">Full screen</button>
    </div>
    <p class="timer-status sr-live" id="status"></p>
    <p class="visually-hidden" id="announce" role="status" aria-live="polite"></p>
  </div>
  <div class="qcard" id="qcard">
    <span class="role-chip" id="role" data-who="A">Ask Candidate A</span>
    <p class="theme-note" id="q-theme"></p>
    <p class="q-one" id="q-text">Loading...</p>
  </div>
  <p class="q-count" id="q-count"></p>
  <div class="nav-group" role="group" aria-label="Questions">
    <button type="button" class="btn nav-btn" id="prev-q" disabled><span aria-hidden="true">&larr;</span> Previous question</button>
    <button type="button" class="btn nav-btn primary" id="next-q">Next question <span aria-hidden="true">&rarr;</span></button>
  </div>
</section>
</div>

<section class="not-in-present" aria-labelledby="how-h">
  <h2 id="how-h">How Part {part} works</h2>
  <p>{ex}</p>
  <p class="timer-note" id="timer-note"></p>
  <p class="small">Keys (letters only): N next question &middot; B previous question &middot; S start or pause the timer &middot; R reset timer &middot; F full screen &middot; G guided practice on or off &middot; C copy student link.</p>
</section>

{samples(part)}
<section class="not-in-present" data-teacher aria-labelledby="t-h">
  <h2 id="t-h">Teacher view</h2>
  <p id="tnote" class="hint-line"></p>
  <h3>Follow-up prompts you can use</h3>
  <ul class="fu-list" id="follow-list"></ul>
  <h3>Student link</h3>
  <p class="lab-note">Opens this exact question on a student's phone in Exam practice, with teacher notes hidden. No registration.</p>
  <div class="lab-controls">
    <input class="field link-box" id="student-link" type="text" readonly aria-label="Student link">
    <button type="button" class="btn" id="copy-btn">Copy student link</button>
    <span class="sr-live" id="copy-status" role="status" aria-live="polite"></span>
  </div>
</section>

<section class="guided guided-box not-in-present" id="guided" aria-labelledby="g-h">
  <h3 id="g-h">Guided practice <span class="guided-note">(hidden in Exam practice)</span></h3>
  <details open><summary>Tips for this part</summary><ul id="tips"></ul></details>
  <details open><summary>Useful language</summary><div id="lang" class="expr"></div></details>
  <details open id="words-wrap"><summary>Words and phrases for this theme</summary><ul class="words" id="words"></ul></details>
</section>

<section class="more not-in-present" aria-labelledby="more-h">
  <h2 id="more-h">More Cambridge-style speaking practice</h2>
  <ul class="more-cards">
    <li><a href="/cambridge/practice/{"discussion" if p1 else "interview"}/"><strong>Part {4 if p1 else 1} practice</strong><span>{"Discussion questions for B2 First and C1 Advanced." if p1 else "Personal interview questions for B2 First and C1 Advanced."}</span></a></li>
    <li><a href="/cambridge/practice/mock/"><strong>Mock speaking test</strong><span>All four parts in order, with timers and a practice sheet.</span></a></li>
    <li><a href="/cambridge/b2-first-speaking-part-2/"><strong>Part 2 and Part 3 practice</strong><span>Photograph long turns and collaborative tasks, with timers.</span></a></li>
  </ul>
  <p class="small">Read the questions as text: <a href="/cambridge/b2-first-speaking-questions/">B2 First Speaking questions</a> &middot; <a href="/cambridge/c1-advanced-speaking-questions/">C1 Advanced Speaking questions</a>.</p>
</section>
'''
    h += foot(["/cambridge/practice/practice-lib.js", "/cambridge/practice/qpractice.js"])
    return h.replace('<body class="cam" data-mode="exam" data-level="b2">', f'<body class="cam" data-mode="exam" data-level="b2" data-part="{part}">')

def write(path, s):
    full = os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    open(full, "w", encoding="utf8", newline="\n").write(s)

if __name__ == "__main__":
    write("interview/index.html", question_page(1))
    write("discussion/index.html", question_page(4))
    import importlib.util, sys
    for m in ("pages_mock",):
        p = os.path.join(os.path.dirname(__file__), m + ".py")
        if os.path.exists(p):
            sys.path.insert(0, os.path.dirname(__file__))
            mod = importlib.import_module(m); mod.build(sys.modules["__main__"] if False else __import__("build_pages"))
    print("pages written")
