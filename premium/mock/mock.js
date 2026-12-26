// PREMIUM mock speaking test: Part 1, 2, 3, 4 and a practice sheet, as one sequence of steps (same engine as the free mock test).
// Free data: questions.json, part3-tasks.json (generic language), cambridge-part2.json. The pack itself (a Premium Part 3 task + Part 4 questions) comes from the server and only if the pass allows it.
// Address: ?pack=b2-mock-p02 reopens the same mock test.
(function () {
  'use strict';
  var P = window.WBP, $ = P.$, $$ = P.$$, body = document.body;
  var params = new URLSearchParams(location.search);
  var Q, T3, P2, S = window.WBPass, catalogue = [], pack = null, shareTok = '';
  var scope = S.takeClassLink(), student = params.get('view') === 'student' || S.isClass();
  if (student) body.setAttribute('data-view', 'student');
  var level = 'b2';
  var test = null, steps = [], si = 0, phaseDone = false, mode = 'exam';

  var timeEl = $('#time'), barEl = $('#bar'), labelEl = $('#phase-label'), statusEl = $('#status');
  var startBtn = $('#start-btn'), pauseBtn = $('#pause-btn'), resetBtn = $('#reset-btn');
  var prevBtn = $('#prev-step'), nextBtn = $('#next-step');

  var timer = P.makeTimer({
    onTick: function (left, total) { timeEl.textContent = P.fmt(left); barEl.style.setProperty('--p', total ? (left / total).toFixed(3) : 1); },
    onDone: function () {
      P.beep(true); phaseDone = true; $('#timer').classList.add('timeup'); labelEl.textContent = 'Time is up';
      pauseBtn.disabled = true; startBtn.textContent = 'Start again';
      var nx = steps[si + 1];
      P.say('Time is up.' + (nx ? ' Next: ' + nx.title + '.' : ''));
    }
  });

  function names() { return [$('#cand-a').value.trim() || 'Candidate A', $('#cand-b').value.trim() || 'Candidate B']; }
  function fill(sel, arr) { var ol = $(sel); ol.textContent = ''; arr.forEach(function (q) { ol.appendChild(P.el('li', null, q)); }); }

  // ---------- build the test from the pack (fixed: the same pack always gives the same test) ----------
  function buildTest() {
    var rnd = P.rng(pack.id);
    var themeById = function (id) { return Q.themes.filter(function (t) { return t.id === id; })[0]; };
    var wanted = pack.part1Themes || [pack.part1Theme];      // v2 packs name both Part 1 themes; older packs name one and the second is drawn
    var th = themeById(wanted[0]) || Q.themes[0];
    var others = Q.themes.filter(function (t) { return t !== th; }), th2 = (wanted[1] && themeById(wanted[1])) || others[Math.floor(rnd() * others.length)];
    var p1 = function (t, n) { return P.shuffle(t[level].p1, rnd).slice(0, n); };
    var a = { opener: Q.openers[level][0], qs: p1(th, 3) }, b = { opener: Q.openers[level][1], qs: p1(th2, 3) };
    var exam = P2.exams.filter(function (e) { return e.level.toLowerCase() === level; })[0];
    var wantedP2 = pack.part2Tasks || [pack.part2Task];      // v2 packs name both Part 2 tasks (one for each candidate)
    var byTask = function (id) { return exam.tasks.filter(function (t) { return t.id === id; })[0]; };
    var ta = byTask(wantedP2[0]) || exam.tasks[0];
    if (pack.photoParts) return { a: a, b: b, p2a: adaptPart2(pack.photoParts[0]), p2b: adaptPart2(pack.photoParts[1]), t3: pack.part3, p4: (pack.part3.part4 || []).slice(), exam: exam };      // Premium photograph mock: both long turns use Premium Part 2 items carried in the pack
    var rest = exam.tasks.filter(function (t) { return t !== ta; }), tb = (wantedP2[1] && byTask(wantedP2[1])) || rest[Math.floor(rnd() * rest.length)];
    return { a: a, b: b, p2a: ta, p2b: tb, t3: pack.part3, p4: (pack.part3.part4 || []).slice(), exam: exam };
  }

  // A Premium Part 2 photograph item, shaped like a free Part 2 task so the same step screen can show it. Photographs are fetched from the server (data: images) and only if the pass allows the mock.
  function adaptPart2(it) {
    var c1 = it.level === 'c1';
    return { id: it.id, premium: true, theme: it.theme, examinerInstruction: it.examinerInstruction, writtenIntro: c1 ? 'Compare two of the pictures.' : 'Compare the photographs.', questions: it.questions, partnerQuestion: it.partnerQuestion,
      photos: it.images.map(function (im) { return { k: im.k, of: it.id, alt: im.alt }; }),
      plan: (c1 ? [['about 10 seconds', 'Choose two pictures and say why in one sentence.'], ['about 25 seconds', 'Compare them and answer the first question.'], ['about 20 seconds', 'Answer the second question.'], ['until time is up', 'Add a further idea or a link to the third picture.']]
        : [['about 10 seconds', 'Say in one sentence how the photographs are different.'], ['about 25 seconds', 'Compare them and give reasons.'], ['about 20 seconds', 'Answer the question.'], ['until time is up', 'Add another reason or possibility.']]).map(function (x) { return { time: x[0], step: x[1] }; }),
      expressions: it.expressions };
  }
  function stepList() {
    var F = P.FACTS[level], n = names();
    return [
      { id: 'p1', part: 1, title: 'Part 1: interview', secs: F.p1, label: 'Part 1' },
      { id: 'p2a', part: 2, title: 'Part 2: ' + n[0] + ' long turn', secs: 60, label: 'Long turn' },
      { id: 'p2ac', part: 2, title: 'Part 2: ' + n[1] + ' comment', secs: 30, label: 'Comment' },
      { id: 'p2b', part: 2, title: 'Part 2: ' + n[1] + ' long turn', secs: 60, label: 'Long turn' },
      { id: 'p2bc', part: 2, title: 'Part 2: ' + n[0] + ' comment', secs: 30, label: 'Comment' },
      { id: 'p3r', part: 3, title: 'Part 3: read the task', secs: 15, label: 'Read the task' },
      { id: 'p3d', part: 3, title: 'Part 3: discuss', secs: 120, label: 'Discuss together' },
      { id: 'p3x', part: 3, title: 'Part 3: decide', secs: 60, label: 'Decide together' },
      { id: 'p4', part: 4, title: 'Part 4: discussion', secs: F.p4, label: 'Part 4' },
      { id: 'sheet', part: 5, title: 'Practice sheet', secs: 0, label: 'Practice sheet' }
    ];
  }

  function p2photos(task) {
    var f = $('#p2-photos'); f.textContent = '';
    task.photos.forEach(function (ph, i) {
      var fig = P.el('figure'), img = P.el('img'); img.alt = ph.alt; img.width = 1200; img.height = 800;
      if (ph.k) { S.image(pack.id, ph.k, 'std', ph.of).then(function (r) { if (r.status === 200) img.src = r.body.src; else img.alt = 'This photograph could not be loaded. Please reload the page.'; }); } else { img.src = '/images/cambridge/' + ph.file + '.webp'; img.loading = 'lazy'; }
      fig.appendChild(img); fig.appendChild(P.el('figcaption', null, level === 'c1' ? 'Picture ' + (i + 1) : 'Photograph ' + (i + 1))); f.appendChild(fig);
    });
  }

  function render() {
    var s = steps[si], n = names(), F = P.FACTS[level];
    $$('.mock-part').forEach(function (e) { e.hidden = (e.getAttribute('data-for').split(' ').indexOf(s.id) < 0); });
    $$('#part-strip li').forEach(function (li) {
      var p = +li.getAttribute('data-p'); li.classList.toggle('on', p === s.part); li.classList.toggle('done', p < s.part);
      if (p === s.part) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    $('#step-title').textContent = s.title;
    $('#step-count').textContent = 'Step ' + (si + 1) + ' of ' + steps.length;
    $$('[data-name="a"]').forEach(function (e) { e.textContent = n[0]; });
    $$('[data-name="b"]').forEach(function (e) { e.textContent = n[1]; });
    prevBtn.disabled = si === 0;
    nextBtn.disabled = si === steps.length - 1;
    prevBtn.querySelector('.nb-text').textContent = si ? 'Back: ' + steps[si - 1].title.replace(/^Part \d: /, '') : 'Back';
    nextBtn.querySelector('.nb-text').textContent = steps[si + 1] ? 'Next: ' + steps[si + 1].title.replace(/^Part (\d): /, 'Part $1, ') : 'End';
    // content per step
    if (s.id === 'p1') {
      $('#p1-opener-a').textContent = test.a.opener.replace('{name}', n[0]); $('#p1-opener-b').textContent = test.b.opener.replace('{name}', n[1]);
      fill('#p1-a', test.a.qs); fill('#p1-b', test.b.qs);
    }
    if (s.id === 'p2a' || s.id === 'p2ac' || s.id === 'p2b' || s.id === 'p2bc') {
      var isA = s.id === 'p2a' || s.id === 'p2bc';
      var task = (s.id === 'p2a' || s.id === 'p2ac') ? test.p2a : test.p2b;
      var speaker = (s.id === 'p2a' || s.id === 'p2ac') ? n[0] : n[1], partner = speaker === n[0] ? n[1] : n[0];
      void isA;
      var long = s.id === 'p2a' || s.id === 'p2b';
      $('#p2-who').textContent = long ? speaker + ' speaks for about one minute' : partner + ' is asked a short question about ' + speaker + "'s " + (level === 'c1' ? 'pictures' : 'photographs');
      $('#p2-line').textContent = long ? task.examinerInstruction : 'Ask ' + partner + ': ' + task.partnerQuestion;
      $('#p2-written').textContent = '';
      var wq = $('#p2-written'); wq.appendChild(P.el('p', null, task.writtenIntro));
      task.questions.forEach(function (q) { wq.appendChild(P.el('p', null, q)); });
      p2photos(task);
      $('#p2-link').href = '/cambridge/' + (level === 'c1' ? 'c1-advanced' : 'b2-first') + '-speaking-part-2/#' + task.id; $('#p2-link').parentNode.hidden = !!task.premium;
      fill('#p2-plan', task.plan.map(function (x) { return x.time + ': ' + x.step; }));
      var ex = $('#p2-expr'); ex.textContent = '';
      task.expressions.forEach(function (g) { var d = P.el('div'); d.appendChild(P.el('h4', null, g.group)); var ul = P.el('ul'); g.items.forEach(function (i) { ul.appendChild(P.el('li', null, i)); }); d.appendChild(ul); ex.appendChild(d); });
    }
    if (s.id === 'p3r' || s.id === 'p3d' || s.id === 'p3x') {
      P.renderRing($('#ring'), test.t3);
      $('#p3-line').textContent = (s.id === 'p3x') ? T3.levels[level].decisionLine : T3.levels[level].examinerLine;
      $('#p3-decision').hidden = s.id !== 'p3x';
      $('#p3-decision').textContent = test.t3.decision;
      var lang = $('#p3-lang'); lang.textContent = '';
      var ul3 = Object.assign({}, T3.levels[level].usefulLanguage); if (test.t3.usefulLanguage) ul3 = Object.assign({ 'For this task': test.t3.usefulLanguage }, ul3);
      Object.keys(ul3).forEach(function (k) { var d = P.el('div'); d.appendChild(P.el('h4', null, k)); var u = P.el('ul'); ul3[k].forEach(function (i) { u.appendChild(P.el('li', null, i)); }); d.appendChild(u); lang.appendChild(d); });
      fill('#p3-hints', T3.levels[level].interaction);
      $('#p3-link').href = '/premium/part3/#' + test.t3.id;
    }
    if (s.id === 'p4') {
      fill('#p4-q', test.p4); $('#p4-theme').textContent = test.t3.title;
      var sup = Q.support[level].p4, l4 = $('#p4-lang'); l4.textContent = '';
      Object.keys(sup.language).forEach(function (k) { var d = P.el('div'); d.appendChild(P.el('h4', null, k)); var u = P.el('ul'); sup.language[k].forEach(function (i) { u.appendChild(P.el('li', null, i)); }); d.appendChild(u); l4.appendChild(d); });
    }
    if (s.id === 'sheet') {
      $('#sum-p2a').textContent = test.p2a.theme + ' (' + n[0] + ')'; $('#sum-p2b').textContent = test.p2b.theme + ' (' + n[1] + ')';
      $('#sum-p3').textContent = test.t3.title; $('#sum-p4').textContent = test.p4.length + ' linked questions';
    }
    // timer
    timer.set(s.secs); phaseDone = false; $('#timer').classList.remove('timeup');
    $('#timer').hidden = !s.secs; $('#timer-help').hidden = !s.secs;
    startBtn.textContent = 'Start timer'; pauseBtn.disabled = true; pauseBtn.textContent = 'Pause';
    labelEl.textContent = s.secs ? s.label : '';
    $('#timer-help').textContent = (s.id === 'p1' ? 'About 2 minutes; the examiner moves on when appropriate.'
      : s.part === 2 ? (s.secs === 60 ? 'One minute, uninterrupted.' : 'About 30 seconds.')
      : s.id === 'p3r' ? 'About 15 seconds to read the task. No speaking yet.'
      : s.id === 'p3d' ? 'About 2 minutes of discussion. You do not have to cover all five ideas.'
      : s.id === 'p3x' ? 'About 1 minute to decide together.'
      : s.id === 'p4' ? F.p4label + ' for ' + F.label + '.' : '');
    P.say(s.title + '.');
    try { var u = new URL(location.href); u.search = '?pack=' + pack.id; u.hash = '#step-' + s.id; history.replaceState(null, '', u.pathname + u.search + u.hash); } catch (e) { /* ignore */ }
  }

  function go(i) { si = Math.max(0, Math.min(steps.length - 1, i)); render(); }

  function start() {
    test = buildTest(); steps = stepList();
    $('#mock-body').hidden = false; $('#mock-intro').hidden = true; $('#pm-locked').hidden = true;
    $('#cand-a').disabled = false; $('#notes-a').value = ''; $('#notes-b').value = '';
    buildSheet();
    $('#total-note').textContent = P.FACTS[level].label + ' speaking test for two candidates: ' + P.FACTS[level].test + ' in the exam.';
    resetShare();
    var h = (location.hash || '').replace('#step-', ''), idx = -1;
    steps.forEach(function (st, k) { if (st.id === h) idx = k; });
    go(idx < 0 ? 0 : idx);
  }
  function shortText(t) { return t.length > 34 ? t.slice(0, 33) + '\u2026' : t; }       // very long option text can make a phone page scroll sideways in some browsers
  function locked(msg) { timer.stop(); test = null; $('#mock-body').hidden = true; $('#pm-locked').hidden = false; $('#pm-locked-msg').textContent = msg; }
  function loadPack(id) {
    var meta = catalogue.filter(function (x) { return x.id === id && x.kind === 'mock'; })[0];
    if (!meta) { locked('That mock test was not found.'); return; }
    timer.stop();
    S.item(meta.id).then(function (r) {
      if (r.status !== 200) { locked(S.why(r)); return; }
      pack = r.body; pack.free = !!meta.free; level = pack.level; body.setAttribute('data-level', level); $('#pack-select').value = meta.id;
      try { history.replaceState(null, '', location.pathname + '?pack=' + meta.id + (student ? '&view=student' : '') + (location.hash || '')); } catch (e) { /* ignore */ }
      start();
    });
  }
  // ----- student link (creator only) -----
  function resetShare() { shareTok = ''; ['mock-link', 'copy-mock', 'revoke-btn'].forEach(function (i) { $('#' + i).hidden = true; }); $('#share-note').textContent = pack && pack.free ? 'This free sample needs no link: it is open to everyone.' : ''; $('#share-btn').hidden = !S.isOwner() || !!(pack && pack.free); }
  $('#share-btn').addEventListener('click', function () {
    S.share(pack.id).then(function (r) {
      if (r.status !== 200) { $('#share-note').textContent = 'Could not make a link. Unlock again on the Premium page.'; return; }
      shareTok = r.body.token; $('#mock-link').value = location.origin + '/premium/mock/?view=student#c=' + r.body.token;
      ['mock-link', 'copy-mock', 'revoke-btn'].forEach(function (i) { $('#' + i).hidden = false; });
      $('#share-note').textContent = 'Works until ' + new Date(r.body.expiresAt * 1000).toLocaleDateString('en-GB') + '. Anyone with this link can open this one mock test.';
    });
  });
  $('#revoke-btn').addEventListener('click', function () {
    if (!shareTok) return;
    S.api('premium-revoke', { method: 'POST', headers: S.headers(S.owner.token), body: JSON.stringify({ token: shareTok }) }).then(function (r) {
      $('#share-note').textContent = r.status === 200 ? 'That student link is switched off.' : 'Could not switch it off. Please try again.';
      if (r.status === 200) ['mock-link', 'copy-mock', 'revoke-btn'].forEach(function (i) { $('#' + i).hidden = true; });
    });
  });

  function buildSheet() {
    var AREAS = ['Grammar and vocabulary', 'Discourse management', 'Pronunciation', 'Interactive communication'];
    var tb = $('#sheet tbody'); tb.textContent = '';
    AREAS.forEach(function (a) {
      var tr = P.el('tr'); tr.appendChild(P.el('td', null, a));
      ['a', 'b'].forEach(function (c) {
        var td = P.el('td'), sel = P.el('select'); sel.setAttribute('aria-label', a + ', candidate ' + c.toUpperCase());
        ['-', '0', '1', '2', '3', '4', '5'].forEach(function (v) { var o = P.el('option', null, v); o.value = v; sel.appendChild(o); });
        td.appendChild(sel); tr.appendChild(td);
      });
      tb.appendChild(tr);
    });
  }

  // ---------- controls ----------
  startBtn.addEventListener('click', function () {
    $('#timer').classList.remove('timeup'); phaseDone = false; timer.set(steps[si].secs); timer.start();
    startBtn.textContent = 'Restart timer'; pauseBtn.disabled = false; pauseBtn.textContent = 'Pause'; labelEl.textContent = steps[si].label + ' running'; P.say('Timer started.');
  });
  pauseBtn.addEventListener('click', function () {
    if (timer.running) { timer.pause(); pauseBtn.textContent = 'Resume'; labelEl.textContent = 'Paused'; P.say('Paused.'); }
    else if (timer.left > 0) { timer.resume(); pauseBtn.textContent = 'Pause'; labelEl.textContent = steps[si].label + ' running'; P.say('Timer running.'); }
  });
  resetBtn.addEventListener('click', function () { timer.set(steps[si].secs); phaseDone = false; $('#timer').classList.remove('timeup'); startBtn.textContent = 'Start timer'; pauseBtn.disabled = true; pauseBtn.textContent = 'Pause'; labelEl.textContent = steps[si].label; });
  nextBtn.addEventListener('click', function () { go(si + 1); });
  prevBtn.addEventListener('click', function () { go(si - 1); });
  $('#build-btn').addEventListener('click', function () { loadPack($('#pack-select').value); });
  $('#cand-a').addEventListener('input', function () { if (test) { steps = stepList(); render(); } });
  $('#cand-b').addEventListener('input', function () { if (test) { steps = stepList(); render(); } });
  $('#copy-mock').addEventListener('click', function () { P.copy($('#mock-link').value, function (ok) { $('#copy-status').textContent = ok ? 'Mock test link copied.' : 'Select the link and copy it.'; }); });
  $('#print-btn').addEventListener('click', function () { window.print(); });
  P.bindSound($('#sound-btn'));
  function setMode(m) { mode = m; body.setAttribute('data-mode', m); try { sessionStorage.setItem('wb_cam_mode', m); } catch (e) { /* ignore */ } $$('button[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === m)); }); }
  $$('button[data-mode]').forEach(function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); }); });
  try { setMode(sessionStorage.getItem('wb_cam_mode') === 'guided' ? 'guided' : 'exam'); } catch (e) { setMode('exam'); }
  var pres = P.presenter($('#stage'), $('#present-btn'));
  P.keys({
    n: function () { if (test && !nextBtn.disabled) nextBtn.click(); }, b: function () { if (test && !prevBtn.disabled) prevBtn.click(); },
    s: function () { if (!test || !steps[si].secs) return; if (timer.running || (timer.left > 0 && timer.left < timer.total)) pauseBtn.click(); else startBtn.click(); },
    r: function () { if (test) resetBtn.click(); }, f: function () { pres.toggle(); }, g: function () { setMode(mode === 'guided' ? 'exam' : 'guided'); },
    Escape: function () { pres.off(); }
  });

  Promise.all([P.fetchJSON('/cambridge/practice/data/questions.json'), P.fetchJSON('/cambridge/part3/part3-tasks.json'), P.fetchJSON('/data/cambridge-part2.json'), S.refresh().then(function () { return S.list(); })])
    .then(function (r) {
      Q = r[0]; T3 = r[1]; P2 = r[2]; catalogue = r[3];
      if (S.notice) $('#pm-status').textContent = S.notice;
      var sel = $('#pack-select'); sel.textContent = '';
      catalogue.filter(function (x) { return x.kind === 'mock'; }).forEach(function (m) { var o = P.el('option', null, shortText((m.free ? 'Free sample: ' : '') + (m.level === 'c1' ? 'C1 ' : 'B2 ') + m.title.replace(/^Premium mock (\d+)/, 'Mock $1'))); o.value = m.id; sel.appendChild(o); });
      if (!sel.options.length) { locked('Premium mock tests could not be loaded. Please reload the page.'); return; }
      if (student) { sel.parentNode.hidden = true; $('#build-btn').hidden = true; }
      var want = scope || params.get('pack');
      if (want) loadPack(want);
    })
    .catch(function (err) { $('#mock-intro').textContent = 'Could not load the test data: ' + (err.message || err) + ' (please reload).'; $('#build-btn').disabled = true; });
})();
