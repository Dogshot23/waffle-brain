#!/usr/bin/env node
// Builds the static Cambridge Speaking Part 2 pages from data/cambridge-part2.json.
//   node scripts/build-cambridge.js            -> prototype build (noindex + banner)
//   node scripts/build-cambridge.js --publish  -> no noindex, no prototype banner
// Output: cambridge/index.html and cambridge/<exam slug>/index.html
// Plain Node, no dependencies. The pages are fully readable without JavaScript.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'cambridge-part2.json'), 'utf8'));
const PUBLISH = process.argv.includes('--publish');
const SITE = 'https://wafflebrain.com';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fs0 = require('fs'), path0 = require('path');
// A task is only built once every one of its photographs has been processed into images/cambridge/.
function hasImages(t) { return t.photos.every((p) => fs0.existsSync(path0.join(__dirname, '..', 'images', 'cambridge', p.file + '.webp'))); }
const TOTAL = { 'b2-first': 6, 'c1-advanced': 4 };   // planned size of each set
DATA.exams.forEach((e) => { const skipped = e.tasks.filter((t) => !hasImages(t)); if (skipped.length) console.log(`${e.id}: waiting for photographs, not built: ${skipped.map((t) => t.id).join(', ')}`); e.tasks = e.tasks.filter(hasImages); });

const CSP = "default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self' https://cloudflareinsights.com; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests";

function head({ title, description, canonicalPath, ogImage, jsonld }) {
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}${canonicalPath}">
${PUBLISH ? '' : '<meta name="robots" content="noindex, nofollow">\n'}<meta property="og:type" content="website">
<meta property="og:site_name" content="WaffleBrain">
<meta property="og:url" content="${SITE}${canonicalPath}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}${ogImage}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Two people in documentary-style photographs: a woman working on a laptop in a busy cafe and a chef plating food in a restaurant kitchen">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SITE}${ogImage}">
<meta property="og:locale" content="en_GB">
<meta name="twitter:card" content="summary_large_image">
<script src="/analytics.js"></script>
<script type="application/ld+json">
${JSON.stringify(jsonld, null, 2)}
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
`;
}

function partNav(active, level) {
  // Same row of speaking parts on every Cambridge page. `level` ('b2' | 'c1') picks the matching Part 2 and Part 3 pages.
  const l = level === 'c1' ? 'c1-advanced' : 'b2-first';
  const q = level === 'c1' ? '?level=c1' : '';
  const items = [['p1', `/cambridge/practice/interview/${q}`, 'Part 1 interview'], ['p2', `/cambridge/${l}-speaking-part-2/`, 'Part 2 long turn'],
    ['p3', `/cambridge/${l}-speaking-part-3/`, 'Part 3 collaborative task'], ['p4', `/cambridge/practice/discussion/${q}`, 'Part 4 discussion'], ['mock', `/cambridge/practice/mock/${q}`, 'Mock test']];
  return `<nav class="parts-row" aria-label="Speaking parts">${items.map(([k, h, t]) => `<a href="${h}"${k === active ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>\n`;
}

function siteHeader(active) {
  return `<header class="cam-top">
  <a class="cam-logo" href="/" aria-label="WaffleBrain home"><span class="logo-img" role="img" aria-label="WaffleBrain"></span></a>
  <nav class="cam-nav" aria-label="Main">
    <a href="/cambridge/"${active === 'hub' ? ' aria-current="page"' : ''}>Cambridge practice</a>
    <a href="/cambridge/guides/">Guides</a>
    <a href="/">WaffleBrain app</a>
    <a href="/student.html">Student Mode</a>
  </nav>
  <button type="button" class="theme-btn" id="theme-toggle" aria-pressed="false" aria-label="Light theme" title="Switch between dark and light theme"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="4" fill="currentColor"/><path d="M10 1.5v2.2M10 16.3v2.2M1.5 10h2.2M16.3 10h2.2M4 4l1.5 1.5M14.5 14.5L16 16M16 4l-1.5 1.5M5.5 14.5L4 16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>
</header>`;
}

const banner = () => PUBLISH ? '' : `<p class="proto-banner" role="note"><strong>Prototype for owner review.</strong> One task per exam so far; hidden from search engines (noindex). Not deployed.</p>`;

function moreStrip() {
  return `<section class="more" aria-labelledby="more-h">
  <h2 id="more-h">More free speaking activities from WaffleBrain</h2>
  <p>WaffleBrain gives online English teachers an instant speaking prompt: press Space and your student has something to talk about. 1,600+ prompts are free.</p>
  <ul class="more-cards">
    <li><a href="/"><strong>Open WaffleBrain (free)</strong><span>Teacher view: General English, Business, Kids, Travel, Debate and Conversation Club, three levels from A1 to B2+.</span></a></li>
    <li><a href="/student.html"><strong>Student Mode (free, no sign-in)</strong><span>Share one link and your student opens the same activities on their own device.</span></a></li>
    <li><a href="/"><strong>Premium collections</strong><span>Cambridge Prompt Cards: 180 quick cards from A2 Key to C1 (not needed for the free practice here), plus IELTS-style, Medical and Hospitality: $9.99 once, for good.</span></a></li>
  </ul>
</section>`;
}

function footer() {
  return `<footer class="cam-foot">
  <p class="ack">${esc(DATA.acknowledgement)}</p>
  <p><a href="/">WaffleBrain</a> &middot; <a href="/cambridge/">Cambridge practice</a> &middot; <a href="/cambridge/guides/">Guides</a> &middot; <a href="/privacy.html">Privacy</a></p>
</footer>`;
}

function photoList(task) {
  const n = task.photos.length;
  const items = task.photos.map((p, i) => `<li class="photo">
        <button type="button" class="photo-btn" data-large="/images/cambridge/${p.file}-large.webp" data-alt="${esc(p.alt)}" aria-label="Enlarge photo ${i + 1}">
          <img src="/images/cambridge/${p.file}.webp" width="1200" height="800" alt="${esc(p.alt)}"${task.number === 1 ? '' : ' loading="lazy"'} decoding="async">
        </button>
        <span class="photo-label" aria-hidden="true">${i + 1}</span>
      </li>`).join('\n      ');
  return `<ul class="photos photos-${n}">\n      ${items}\n    </ul>`;
}

function list(items) { return `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`; }

function taskArticle(exam, task) {
  const total = TOTAL[exam.id];
  const q = task.questions;
  const qHtml = q.length === 1
    ? `<p class="q-one">${esc(q[0])}</p>`
    : `<ol class="q-list">${q.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>`;
  const expr = task.expressions.map((g) => `<div class="expr-group"><h4>${esc(g.group)}</h4>${list(g.items)}</div>`).join('');
  const plan = `<ol class="plan">${task.plan.map((s) => `<li><span class="plan-time">${esc(s.time)}</span> ${esc(s.step)}</li>`).join('')}</ol>`;
  return `<article class="task" id="${task.id}" data-task="${task.id}" data-long-secs="${exam.timers.long}" data-partner-secs="${exam.timers.partner}">
  <header class="task-head">
    <p class="eyebrow">Task ${task.number} of ${total}</p>
    <h2>${esc(task.theme)}</h2>
  </header>
  <p class="instruction"><span class="label">Teacher can say</span> ${esc(task.examinerInstruction)}</p>

  <div class="stage" data-stage>
    <div class="q-strip">
      <p class="q-intro">${esc(task.writtenIntro)}</p>
      ${qHtml}
    </div>
    ${photoList(task)}
    <p class="photo-ack">AI-generated illustrations for speaking practice.</p>

    <div class="timer" data-timer>
      <div class="timer-read"><span class="timer-time" data-time>${Math.floor(exam.timers.long / 60)}:${String(exam.timers.long % 60).padStart(2, '0')}</span><span class="timer-mode" data-mode-label>Long turn</span></div>
      <div class="timer-bar" aria-hidden="true"><span data-bar></span></div>
      <div class="timer-controls">
        <div class="seg" role="group" aria-label="Timer length">
          <button type="button" class="seg-btn" data-preset="long" aria-pressed="true">1:00 long turn</button>
          <button type="button" class="seg-btn" data-preset="partner" aria-pressed="false">0:30 partner</button>
        </div>
        <button type="button" class="btn primary" data-act="start">Start</button>
        <button type="button" class="btn" data-act="reset">Reset</button>
      </div>
      <p class="timer-status" role="status" aria-live="polite" data-status></p>
      <p class="timer-hint" data-hint hidden>Keep going: add another reason, a difference or a possibility.</p>
    </div>

    <div class="partner">
      <button type="button" class="btn" data-act="reveal" aria-expanded="false">Partner follow-up question</button>
      <p class="partner-q" data-partner hidden>${esc(task.partnerQuestion)}</p>
    </div>

    <div class="stage-tools">
      <button type="button" class="btn" data-act="present">Present full screen</button>
      <button type="button" class="btn" data-act="copylink">Copy student link</button>
      <button type="button" class="btn ghost" data-act="keys">Shortcuts</button>
    </div>
  </div>

  <section class="guided" data-guided aria-label="Guided practice support: ${esc(task.theme)}">
    <h3>Guided practice <span class="guided-note">Optional support, separate from the exam view</span></h3>
    <details><summary>Objectives and plan</summary>${list(task.objectives)}<h4>Plan for one minute</h4>${plan}</details>
    <details><summary>Useful expressions</summary><div class="expr">${expr}</div></details>
    <details><summary>Vocabulary</summary><p class="vocab">${task.vocabulary.map(esc).join(' &middot; ')}</p></details>
    <details><summary>If you run out of ideas</summary>${list(task.keepGoing)}<h4>Sentence starters</h4>${list(task.scaffolds)}</details>
    <div data-teacher>
      <details><summary>Teacher guidance</summary>${list(task.teacherNotes)}</details>
      <details><summary>Model answer</summary><p class="model">${esc(task.modelAnswer)}</p><h4>Model partner answer</h4><p class="model">${esc(task.modelPartnerAnswer)}</p></details>
      <details><summary>Extension questions</summary>${list(task.extensionQuestions)}</details>
    </div>
  </section>
</article>`;
}

function examPage(exam) {
  const pathName = `/cambridge/${exam.slug}/`;
  const first = exam.tasks[0].photos[0].file;
  const jsonld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'WaffleBrain', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: 'Cambridge practice', item: SITE + '/cambridge/' },
        { '@type': 'ListItem', position: 3, name: exam.name + ' Speaking Part 2', item: SITE + pathName } ] },
      { '@type': 'LearningResource', name: exam.title, description: exam.metaDescription, url: SITE + pathName,
        inLanguage: 'en', isAccessibleForFree: true, learningResourceType: 'Speaking activity',
        educationalUse: 'Speaking practice', teaches: 'Spoken English',
        educationalLevel: exam.level, audience: { '@type': 'EducationalAudience', educationalRole: ['teacher', 'student'] } }
    ]
  };
  const tasks = exam.tasks.map((t) => taskArticle(exam, t)).join('\n\n');
  const cards = exam.tasks.map((t) => `<li><a href="#${t.id}"><img src="/images/cambridge/${t.photos[0].file}.webp" width="1200" height="800" alt="" loading="lazy"><span class="card-text"><strong>Task ${t.number}: ${esc(t.theme)}</strong><span>${t.questions.map(esc).join(' ')}</span></span></a></li>`).join('');
  return head({ title: exam.metaTitle, description: exam.metaDescription, canonicalPath: pathName, ogImage: '/images/cambridge/og-cambridge.jpg', jsonld }) +
`<body class="cam" data-exam="${exam.id}">
${siteHeader('exam')}
<main class="cam-main">
${banner()}
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">WaffleBrain</a> / <a href="/cambridge/">Cambridge practice</a> / ${esc(exam.name)}</nav>
${partNav('p2', exam.level.toLowerCase().startsWith('c1') ? 'c1' : 'b2')}<h1>${esc(exam.title)}</h1>
<p class="lede">${esc(exam.intro)}</p>

<div class="modebar">
  <div class="seg" role="group" aria-label="Practice mode">
    <button type="button" class="seg-btn" data-mode="exam" aria-pressed="true">Exam practice</button>
    <button type="button" class="seg-btn" data-mode="guided" aria-pressed="false">Guided practice</button>
  </div>
  <p class="modebar-note"><strong>Exam practice</strong>: photographs, question, timer and partner question only. <strong>Guided practice</strong>: the same task with useful expressions, vocabulary, a speaking plan and teacher guidance underneath.</p>
</div>

<section class="how" aria-labelledby="how-h">
  <h2 id="how-h">How Part 2 works</h2>
  <ul>${exam.howItWorks.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
  <p class="small">These are Cambridge-style tasks written for practice. Exact wording and timing in the real exam may differ.</p>
  <p class="small">Want the full picture first? Read the <a href="/cambridge/guides/${exam.slug}-guide/">${esc(exam.name)} Speaking Part 2 guide</a>.</p>
  <p class="small">Next: practise <a href="/cambridge/${exam.slug.replace('part-2', 'part-3')}/">${esc(exam.name)} Speaking Part 3</a>, the collaborative task.</p>
</section>

<section class="tasks" aria-labelledby="tasks-h">
  <h2 id="tasks-h">Tasks</h2>
  <ul class="task-cards">${cards}</ul>
</section>

<div class="tasks-wrap">
${tasks}
</div>

<p class="small">Want the interview and discussion questions as text? See <a href="/cambridge/${exam.level.toLowerCase().startsWith('c1') ? 'c1-advanced' : 'b2-first'}-speaking-questions/">${exam.level.toLowerCase().startsWith('c1') ? 'C1 Advanced' : 'B2 First'} Speaking questions: Part 1 and Part 4</a>.</p>
${moreStrip()}
</main>
${footer()}

<dialog class="lightbox" id="lightbox" aria-label="Enlarged photograph">
  <form method="dialog"><button class="lb-close" aria-label="Close enlarged photograph">&#10005;</button></form>
  <img id="lightbox-img" alt="">
</dialog>
<dialog class="keysbox" id="keysbox" aria-labelledby="keys-h">
  <h2 id="keys-h">Keyboard shortcuts</h2>
  <p>Single letters only; Space and the arrow keys are not used on this page.</p>
  <dl><dt><kbd>T</kbd></dt><dd>Start or pause the timer</dd><dt><kbd>R</kbd></dt><dd>Reset the timer</dd><dt><kbd>G</kbd></dt><dd>Switch Guided / Exam practice</dd><dt><kbd>P</kbd></dt><dd>Show or hide the partner question</dd><dt><kbd>F</kbd></dt><dd>Present full screen</dd><dt><kbd>Esc</kbd></dt><dd>Leave full screen or close</dd></dl>
  <p><label><input type="checkbox" id="keys-off"> Turn shortcuts off (until you reload)</label></p>
  <form method="dialog"><button class="btn primary">Close</button></form>
</dialog>
<script src="/cambridge/cambridge.js"></script>
</body>
</html>
`;
}

function hubPage() {
  const jsonld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'WaffleBrain', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: 'Cambridge practice', item: SITE + '/cambridge/' } ] },
      { '@type': 'CollectionPage', name: 'Cambridge Speaking practice: Parts 1 to 4 and mock test', url: SITE + '/cambridge/', inLanguage: 'en', isAccessibleForFree: true }
    ]
  };
  const cards = DATA.exams.map((e) => `<li class="exam-card"><a href="/cambridge/${e.slug}/"><img src="/images/cambridge/${e.tasks[0].photos[0].file}.webp" width="1200" height="800" alt="" loading="lazy"><span class="card-text"><strong>${esc(e.name)} Speaking Part 2</strong><span>${esc(e.intro)}</span><span class="card-go">Practise now &rarr;</span></span></a></li>`).join('');
  return head({
    title: 'Cambridge Speaking Part 2 Photographs, Parts 1 to 4 | WaffleBrain',
    description: 'Free Cambridge-style Speaking practice for B2 First and C1 Advanced: interview, photograph tasks, collaborative tasks, discussion and a mock test, with timers.',
    canonicalPath: '/cambridge/', ogImage: '/images/cambridge/og-cambridge.jpg', jsonld }) +
`<body class="cam cam-hub">
${siteHeader('hub')}
<main class="cam-main">
${banner()}
<h1>Cambridge Speaking practice: all four parts and a mock test</h1>
<p class="lede">Free, exam-style speaking practice for B2 First and C1 Advanced: the interview (Part 1), photograph long turns (Part 2), collaborative tasks (Part 3), discussion (Part 4) and a full mock test. Start with <strong>Part 2</strong> below, or jump straight to any part. Choose an exam, then use <strong>Exam practice</strong> for a clean timed task or <strong>Guided practice</strong> for useful language, a plan and teacher notes. Works on a shared screen in an online lesson, and students can open the same task on their own device.</p>
${partNav('', 'b2')}<h2 id="p2-h">Speaking Part 2: photograph long turn</h2>
<ul class="exam-cards">${cards}</ul>
<section class="part3-cards" aria-labelledby="p3-h"><h2 id="p3-h">Speaking Part 3: collaborative task</h2>
<p>Discuss a question and five ideas with a partner, then decide together. Reading timer, 2-minute discussion and 1-minute decision included.</p>
<ul class="exam-cards"><li class="exam-card"><a href="/cambridge/b2-first-speaking-part-3/"><span class="card-text"><strong>B2 First Speaking Part 3</strong><span>Four Cambridge-style tasks with a question, five ideas and the exam timings.</span><span class="card-go">Practise now &rarr;</span></span></a></li><li class="exam-card"><a href="/cambridge/c1-advanced-speaking-part-3/"><span class="card-text"><strong>C1 Advanced Speaking Part 3</strong><span>Four Cambridge-style tasks with a central question, five ideas and the exam timings.</span><span class="card-go">Practise now &rarr;</span></span></a></li></ul></section>
<section class="part3-cards" aria-labelledby="p14-h"><h2 id="p14-h">Part 1, Part 4 and the mock test</h2>
<p>Interview and discussion questions for both exams, and a full practice speaking test for a pair of candidates.</p>
<ul class="exam-cards"><li class="exam-card"><a href="/cambridge/practice/interview/"><span class="card-text"><strong>Speaking Part 1: interview</strong><span>Personal questions by theme, with follow-up prompts and a 2-minute timer.</span><span class="card-go">Practise now &rarr;</span></span></a></li><li class="exam-card"><a href="/cambridge/practice/discussion/"><span class="card-text"><strong>Speaking Part 4: discussion</strong><span>Discussion questions, including sets that follow each Part 3 task.</span><span class="card-go">Practise now &rarr;</span></span></a></li><li class="exam-card"><a href="/cambridge/practice/mock/"><span class="card-text"><strong>Mock speaking test</strong><span>Parts 1 to 4 in order, with timers and a practice sheet.</span><span class="card-go">Start a mock test &rarr;</span></span></a></li><li class="exam-card"><a href="/cambridge/b2-first-speaking-questions/"><span class="card-text"><strong>B2 First Speaking questions</strong><span>Part 1 and Part 4 questions by topic, with answer examples.</span><span class="card-go">Read the questions &rarr;</span></span></a></li><li class="exam-card"><a href="/cambridge/c1-advanced-speaking-questions/"><span class="card-text"><strong>C1 Advanced Speaking questions</strong><span>Part 1 and Part 4 questions by topic, with answer examples.</span><span class="card-go">Read the questions &rarr;</span></span></a></li></ul></section>
<section class="how"><h2>Two ways to practise</h2>
<ul><li><strong>Exam practice:</strong> photographs, the written question, a one-minute timer and a partner follow-up question. Nothing else on screen.</li>
<li><strong>Guided practice:</strong> the same task, with an optional plan, useful expressions, vocabulary, ideas for when you run out of things to say, and teacher guidance. It sits below the task and is collapsed until you open it.</li></ul>
<p class="small">All tasks are Cambridge-style practice written for this site.</p>
<p class="small">New to Speaking Part 2? Read the <a href="/cambridge/guides/b2-first-speaking-part-2-guide/">B2 First guide</a> or the <a href="/cambridge/guides/c1-advanced-speaking-part-2-guide/">C1 Advanced guide</a>, or see <a href="/cambridge/guides/">all Cambridge Speaking guides</a>.</p></section>
${moreStrip()}
</main>
${footer()}
<script src="/cambridge/cambridge.js"></script>
</body>
</html>
`;
}

function write(rel, content) {
  const file = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  console.log('wrote', rel, Buffer.byteLength(content), 'bytes');
}

write('cambridge/index.html', hubPage());
DATA.exams.forEach((e) => write(`cambridge/${e.slug}/index.html`, examPage(e)));
if (!PUBLISH) console.log('Prototype build: noindex + banner. Use --publish for the real build.');
