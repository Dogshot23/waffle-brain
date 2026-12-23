# Generates the two static Speaking question pages (Part 1 and Part 4 questions) for B2 First and C1 Advanced.
# Run from the repository root:  python scripts/build-question-pages.py
# Reads (never modifies) cambridge/practice/data/questions.json, part4-links.json and bank-extra.json, the same files the
# interview and discussion practice tools use, and writes plain HTML so the questions are in the served page without JavaScript.
# Output: cambridge/<exam-slug>-speaking-questions/index.html  (generated: never hand-edit).
import json, html, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "practice"))
import build_pages as bp   # reuse site CSP, header, footer, acknowledgement and theme icon

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(REPO, "cambridge", "practice", "data")
SITE = bp.SITE
E = html.escape
def load(n): return json.load(open(os.path.join(DATA, n), encoding="utf8"))

Q, LINKS, BANK = load("questions.json"), load("part4-links.json"), load("bank-extra.json")

L = {
 "b2": dict(slug="b2-first-speaking-questions", name="B2 First", long="B2 First (FCE)", other="c1", q="", mins4="4", total="14", g2="b2-first-speaking-part-2-guide",
   g3="b2-first-speaking-part-3-guide", p2="b2-first-speaking-part-2", p3="b2-first-speaking-part-3",
   title="B2 First Speaking Part 1 and Part 4 Questions | WaffleBrain",
   desc="Free B2 First (FCE) Speaking practice questions for Part 1 interview and Part 4 discussion, by topic, with answer examples and timer practice. Original wording.",
   lede="Questions for B2 First Speaking Part 1 (the interview) and Part 4 (the discussion), grouped by topic so you can practise one theme at a time. All questions are original, written for WaffleBrain and in the style of the exam, and you can try any of them with a timer in the free practice tools."),
 "c1": dict(slug="c1-advanced-speaking-questions", name="C1 Advanced", long="C1 Advanced (CAE)", other="b2", q="?level=c1", mins4="5", total="15", g2="c1-advanced-speaking-part-2-guide",
   g3="c1-advanced-speaking-part-3-guide", p2="c1-advanced-speaking-part-2", p3="c1-advanced-speaking-part-3",
   title="C1 Advanced Speaking Part 1 and Part 4 Questions | WaffleBrain",
   desc="Free C1 Advanced (CAE) Speaking practice questions for Part 1 interview and Part 4 discussion, by topic, with answer examples and timers. Original wording.",
   lede="Questions for C1 Advanced Speaking Part 1 (the interview) and Part 4 (the discussion), grouped by topic. At this level the questions ask you to reflect, weigh ideas and speculate, not just to describe. All questions are original, written for WaffleBrain and in the style of the exam, and you can practise any of them with a timer in the free tools."),
}

def uniq(seq):
    seen, out = set(), []
    for s in seq:
        if s not in seen: seen.add(s); out.append(s)
    return out

def p1_groups(lv):
    g = [(t["label"], t[lv]["p1"]) for t in Q["themes"]]
    b = {}
    for i in BANK["items"]:
        if i["level"] == lv and i["part"] == 1: b.setdefault(i["theme"], []).append(i["text"])
    seen = {x for _, qs in g for x in qs}
    return g, [(k, [x for x in v if x not in seen]) for k, v in sorted(b.items())]

def p4_groups(lv):
    g = [(t["label"], t[lv]["p4"]) for t in Q["themes"]]
    tasks = [(v["theme"], v["questions"]) for k, v in LINKS["links"].items() if k.startswith(lv + "-")]
    b = {}
    for i in BANK["items"]:
        if i["level"] == lv and i["part"] == 4: b.setdefault(i["theme"], []).append(i["text"])
    return g, tasks, sorted(b.items())

def slug(s): return "".join(c if c.isalnum() else "-" for c in s.lower()).strip("-")

def qblock(groups, prefix):
    out = []
    for label, qs in groups:
        if not qs: continue
        out.append('<section class="qgroup" aria-labelledby="%s-%s"><h3 id="%s-%s">%s</h3><ol>%s</ol></section>' % (
            prefix, slug(label), prefix, slug(label), E(label), "".join("<li>%s</li>" % E(x) for x in qs)))
    return '<div class="qgrid">' + "".join(out) + "</div>"

def count(groups): return sum(len(qs) for _, qs in groups)

EX = {
 "b2": dict(
  p1q="Do you enjoy cooking?", p1w="Yes.", p1g="Yes, I do, mainly at weekends. I like trying new recipes, and last Sunday I made a big pasta dish for my family, which they loved.",
  p1n="A reason (I like trying new recipes) and a short example (last Sunday) turn a one-word answer into about twenty seconds of speaking.",
  p4q="Do you think people spend too much time on their phones?", p4a="I think a lot of people do, especially young people. In my opinion it can stop them talking to each other, but on the other hand phones are useful for work. What do you think?",
  p4n="Give an opinion, a reason, a contrast, and then invite your partner in. Reacting to what your partner says counts as much as your own answer.",
  mistakes=[("Answering with one word or one short sentence.", "Add a reason or a short example every time: because..., for example..."),
            ("Memorising a speech and using it for any question.", "Listen to the exact question and answer that, in your own words."),
            ("Talking only to the examiner in Part 4.", "Respond to your partner too: agree, disagree politely, or ask what they think.")],
  tips=["Answer the question first, then add a reason or example. Aim for two or three sentences, about 15 to 30 seconds.",
        "Part 1 questions are personal, so talk about your real life. It is fine to say 'Let me think' for a second.",
        "In Part 4, give an opinion and a reason, then bring your partner in with 'What do you think?'",
        "Practise one topic at a time: read three questions, close the page and answer them aloud with a timer."]),
 "c1": dict(
  p1q="What do you do to switch off after a demanding day?", p1w="I watch TV.", p1g="Usually I go for a long walk without my phone, which lets my mind settle. It sounds simple, but it makes a real difference, and when I skip it I notice I am much more irritable the next day.",
  p1n="At C1 a reason and an example are the minimum. The stronger answer adds a consequence or a small reflection without becoming a speech.",
  p4q="To what extent is social media changing the way we form friendships?", p4a="It may well be changing the way friendships begin, since it is so easy to connect with people we would never meet otherwise. That said, I would question whether those connections are as deep, because they often depend on a screen. Would you see it differently?",
  p4n="Hedge ('it may well be'), concede ('that said'), develop ('because...') and involve your partner. You are showing range and control, not trying to be right.",
  mistakes=[("Giving a reason and an example but stopping there on abstract questions.", "Add a consequence, a counter-point or a condition: which means..., unless..., it largely depends on..."),
            ("Memorised, over-formal answers that do not match the question.", "Use natural, flexible language and answer the exact question you were asked."),
            ("Dominating Part 4 or waiting passively for a turn.", "Share the time: respond to your partner's point, develop it or challenge it politely, then hand over.")],
  tips=["Answer directly, then develop: a reason, an example and, if it fits, a consequence or a small reflection. Keep each answer to roughly 20 to 40 seconds.",
        "Part 1 questions are still personal, so do not turn them into essays. Natural and fluent beats clever.",
        "In Part 4, move from your personal experience to a general view. Phrases such as 'to some extent' and 'it depends on' show you can speculate.",
        "Practise abstract topics (education, work, technology, society) by answering one question in 30 seconds, then again adding a different angle."]),
}

def page(lv):
    c, ex = L[lv], EX[lv]
    path = "/cambridge/%s/" % c["slug"]; q = c["q"]
    g1, b1 = p1_groups(lv); g4, tasks, b4 = p4_groups(lv)
    n1, n4 = count(g1) + count(b1), count(g4) + count(tasks) + count(b4)
    other = L[c["other"]]
    jsonld = json.dumps({"@context": "https://schema.org", "@graph": [
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "WaffleBrain", "item": SITE + "/"},
            {"@type": "ListItem", "position": 2, "name": "Cambridge practice", "item": SITE + "/cambridge/"},
            {"@type": "ListItem", "position": 3, "name": c["name"] + " Speaking questions", "item": SITE + path}]},
        {"@type": "LearningResource", "name": c["name"] + " Speaking Part 1 and Part 4 questions", "description": c["desc"], "url": SITE + path,
         "inLanguage": "en", "isAccessibleForFree": True, "learningResourceType": "Practice questions", "educationalUse": "Speaking practice",
         "teaches": "Spoken English", "educationalLevel": lv.upper(), "audience": {"@type": "EducationalAudience", "educationalRole": ["student", "teacher"]},
         "author": {"@type": "Organization", "name": "WaffleBrain", "url": SITE + "/"}}]}, indent=2)
    rows = [("Part 1: interview", "The examiner asks each candidate personal questions about home, work or study, free time and plans. About 2 minutes."),
            ("Part 4: discussion", "The examiner asks both candidates questions on the topic of Part 3. It lasts %s minutes." % c["mins4"]),
            ("Whole Speaking test", "%s minutes for a pair of candidates." % c["total"])]
    toc = [("format", "Format of Part 1 and Part 4"), ("part1", "Part 1 questions by topic (%d)" % n1), ("part4", "Part 4 questions by topic (%d)" % n4),
           ("answer", "How to answer"), ("practise", "Practise with a timer"), ("related", "Related practice and guides")]
    h = f'''<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="{bp.CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>{E(c["title"])}</title>
<meta name="description" content="{E(c["desc"])}">
<link rel="canonical" href="{SITE}{path}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="WaffleBrain">
<meta property="og:locale" content="en_GB">
<meta property="og:url" content="{SITE}{path}">
<meta property="og:title" content="{E(c["title"])}">
<meta property="og:description" content="{E(c["desc"])}">
<meta property="og:image" content="{SITE}/images/cambridge/og-cambridge.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="WaffleBrain Cambridge-style speaking practice">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{E(c["title"])}">
<meta name="twitter:description" content="{E(c["desc"])}">
<meta name="twitter:image" content="{SITE}/images/cambridge/og-cambridge.jpg">
<script src="/analytics.js"></script>
<script type="application/ld+json">
{jsonld}
</script>
<link rel="preload" href="/fonts/fraunces-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/plus-jakarta-sans-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/fonts/fonts.css">
<script src="/theme.js"></script>
<link rel="stylesheet" href="/cambridge/cambridge.css">
<link rel="stylesheet" href="/cambridge/guides/guides.css">
<link rel="stylesheet" href="/cambridge/question-pages.css">
<link rel="icon" href="/images/favicon.ico">
<meta name="theme-color" content="#0E2347">
</head>
<body class="cam guide-page q-page">
<header class="cam-top">
  <a class="cam-logo" href="/" aria-label="WaffleBrain home"><span class="logo-img" role="img" aria-label="WaffleBrain"></span></a>
  <nav class="cam-nav" aria-label="Main">{bp.nav("")}</nav>
  <button type="button" class="theme-btn" id="theme-toggle" aria-pressed="false" aria-label="Light theme" title="Switch between dark and light theme">{bp.THEME_SVG}</button>
</header>
<main class="cam-main">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">WaffleBrain</a> / <a href="/cambridge/">Cambridge practice</a> / <span aria-current="page">{c["name"]} Speaking questions</span></nav>
<nav class="parts-row" aria-label="Speaking parts"><a href="/cambridge/practice/interview/{q}">Part 1 interview</a><a href="/cambridge/{c["p2"]}/">Part 2 long turn</a><a href="/cambridge/{c["p3"]}/">Part 3 collaborative task</a><a href="/cambridge/practice/discussion/{q}">Part 4 discussion</a><a href="/cambridge/practice/mock/{q}">Mock test</a></nav>
<div class="guide-wrap">
<nav class="toc" aria-label="On this page"><p class="toc-title">On this page</p><ol>{"".join('<li><a href="#%s">%s</a></li>' % t for t in toc)}</ol></nav>
<article class="guide">
<h1>{c["name"]} Speaking questions: Part 1 and Part 4</h1>
<p class="meta-line">Last updated 2026-12-23 &middot; {n1} Part 1 and {n4} Part 4 questions &middot; free, no sign-in</p>
<p class="lede">{E(c["lede"])}</p>
<div class="cta"><h2>Practise these questions with a timer</h2><p>The interview and discussion tools show one question at a time, with a timer, partner roles and follow-up prompts. Free, no sign-in.</p><div class="cta-row"><a class="btn primary" href="/cambridge/practice/interview/{q}">Part 1 interview practice</a><a class="btn primary" href="/cambridge/practice/discussion/{q}">Part 4 discussion practice</a><a class="btn" href="/cambridge/practice/mock/{q}">Full mock speaking test</a></div></div>
<h2 id="format">Format of Part 1 and Part 4</h2>
<div class="table-wrap"><table><caption>{c["name"]} Speaking: Part 1 and Part 4 at a glance</caption><thead><tr><th scope="col">Part</th><th scope="col">What happens</th></tr></thead><tbody>{"".join('<tr><th scope="row">%s</th><td>%s</td></tr>' % (E(a), E(b)) for a, b in rows)}</tbody></table></div>
<p class="small">Timings follow the Cambridge English exam format page for {c["name"]} and the WaffleBrain <a href="/cambridge/guides/{c["g3"]}/">Part 3 guide</a>. Part 4 builds on the theme of Part 3, so practising both together is useful. Check Cambridge for the current format before exam day.</p>
<h2 id="part1">Part 1 interview questions by topic</h2>
<p>These are the kind of personal questions an examiner asks in Part 1. Pick a topic, read the questions and answer each one aloud in two or three sentences.</p>
{qblock(g1, "p1")}
{('<h3 class="sub">More Part 1 topics</h3>' + qblock(b1, "p1b")) if count(b1) else ""}
<h2 id="part4">Part 4 discussion questions by topic</h2>
<p>Part 4 questions move from personal experience to opinions about society. They are written to be discussed with a partner, so try answering and then asking your partner what they think.</p>
{qblock(g4, "p4")}
<h3 class="sub">Discussion questions that follow a Part 3 task</h3>
<p>Each set below follows the theme of one of our <a href="/cambridge/{c["p3"]}/">{c["name"]} Part 3 tasks</a>. Do the Part 3 task first, then discuss these questions as Part 4.</p>
{qblock(tasks, "p4t")}
{('<h3 class="sub">More Part 4 topics</h3>' + qblock(b4, "p4b")) if count(b4) else ""}
<h2 id="answer">How to answer</h2>
<ul>{"".join("<li>%s</li>" % E(t) for t in ex["tips"])}</ul>
<div class="example"><span class="tag">Original example: Part 1</span><p class="q">{E(ex["p1q"])}</p><p><strong>Too short:</strong> {E(ex["p1w"])}</p><p class="answer"><em>Developed:</em> {E(ex["p1g"])}</p><p class="annot">{E(ex["p1n"])}</p></div>
<div class="example"><span class="tag">Original example: Part 4</span><p class="q">{E(ex["p4q"])}</p><p class="answer"><em>Answer:</em> {E(ex["p4a"])}</p><p class="annot">{E(ex["p4n"])}</p></div>
<h3>Common mistakes</h3>
<ul class="mistakes">{"".join('<li><span class="bad">%s</span><span class="fix">%s</span></li>' % (E(a), E(b)) for a, b in ex["mistakes"])}</ul>
<h2 id="practise">Practise with a timer</h2>
<p>Reading questions is only the first step. To get ready for the real test, say your answers aloud against the clock, ideally with a partner or a teacher.</p>
<ul><li><strong>On your own:</strong> open <a href="/cambridge/practice/interview/{q}">Part 1 interview practice</a>, choose a theme and answer each question for about 30 seconds.</li><li><strong>With a partner:</strong> use <a href="/cambridge/practice/discussion/{q}">Part 4 discussion practice</a>, take turns to answer and respond to each other.</li><li><strong>All four parts:</strong> run the <a href="/cambridge/practice/mock/{q}">mock speaking test</a> for a pair of candidates.</li><li><strong>Teachers:</strong> the tools work on a shared screen and each question has a student link that opens on a phone.</li></ul>
<h2 id="related">Related practice and guides</h2>
<ul class="more-list"><li><a href="/cambridge/{c["p2"]}/">{c["name"]} Speaking Part 2 photograph practice</a></li><li><a href="/cambridge/{c["p3"]}/">{c["name"]} Speaking Part 3 collaborative task practice</a></li><li><a href="/cambridge/guides/{c["g2"]}/">{c["name"]} Part 2 guide</a> and <a href="/cambridge/guides/{c["g3"]}/">Part 3 guide</a></li><li><a href="/cambridge/{other["slug"]}/">{other["name"]} Speaking questions: Part 1 and Part 4</a></li><li><a href="/cambridge/guides/">All Cambridge Speaking guides</a></li></ul>
<p class="small">Sources: Cambridge English exam format pages for <a href="https://www.cambridgeenglish.org/exams-and-tests/{"first" if lv == "b2" else "advanced"}/exam-format/" rel="noopener">{c["name"]}</a>, read 2026-12-23. All questions and examples are original WaffleBrain practice material.</p>
</article>
</div>
</main>
<footer class="cam-foot">
  <p class="ack">{bp.ACK_TEXT}</p>
  <p><a href="/">WaffleBrain</a> &middot; <a href="/cambridge/">Cambridge practice</a> &middot; <a href="/cambridge/guides/">Guides</a> &middot; <a href="/privacy.html">Privacy</a></p>
</footer>
</body>
</html>
'''
    return c["slug"], h

if __name__ == "__main__":
    for lv in ("b2", "c1"):
        s, h = page(lv)
        d = os.path.join(REPO, "cambridge", s); os.makedirs(d, exist_ok=True)
        open(os.path.join(d, "index.html"), "w", encoding="utf8", newline="\n").write(h)
        print("wrote cambridge/%s/index.html (%d bytes)" % (s, len(h)))
