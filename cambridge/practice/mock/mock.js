// Mock speaking test (practice run): Part 1, 2, 3, 4 and a practice sheet, as one sequence of steps.
// Data: ../data/questions.json, ../data/part4-links.json, /cambridge/part3/part3-tasks.json, /data/cambridge-part2.json
// Share link: ?level=b2|c1&seed=xxxxxx reopens the same mock test.
(function () {
  'use strict';
  var P = window.WBP, $ = P.$, $$ = P.$$, body = document.body;
  var params = new URLSearchParams(location.search);
  var Q, LINKS, T3, P2;
  var level = params.get('level') === 'c1' ? 'c1' : 'b2';
  var seed = params.get('seed') || '';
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

  // ---------- build the test from a seed ----------
  function buildTest() {
    var rnd = P.rng(seed + '|' + level);
    var themes = P.shuffle(Q.themes, rnd);
    var p1 = function (t, n) { return P.shuffle(t[level].p1, rnd).slice(0, n); };
    var a = { opener: Q.openers[level][0], qs: p1(themes[0], 3) }, b = { opener: Q.openers[level][1], qs: p1(themes[1], 3) };
    var exam = P2.exams.filter(function (e) { return e.level.toLowerCase() === level; })[0];
    var tasks2 = P.shuffle(exam.tasks, rnd);
    var t3list = T3.tasks.filter(function (t) { return t.level === level; });
    var t3 = t3list[Math.floor(rnd() * t3list.length)];
    var p4 = P.shuffle(LINKS.links[t3.id].questions, rnd);
    return { a: a, b: b, p2a: tasks2[0], p2b: tasks2[1], t3: t3, p4: p4, exam: exam };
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
      var fig = P.el('figure'), img = P.el('img'); img.src = '/images/cambridge/' + ph.file + '.webp'; img.alt = ph.alt; img.loading = 'lazy';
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
      $('#p2-link').href = '/cambridge/' + (level === 'c1' ? 'c1-advanced' : 'b2-first') + '-speaking-part-2/#' + task.id;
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
      var ul3 = T3.levels[level].usefulLanguage;
      Object.keys(ul3).forEach(function (k) { var d = P.el('div'); d.appendChild(P.el('h4', null, k)); var u = P.el('ul'); ul3[k].forEach(function (i) { u.appendChild(P.el('li', null, i)); }); d.appendChild(u); lang.appendChild(d); });
      fill('#p3-hints', T3.levels[level].interaction);
      $('#p3-link').href = '/cambridge/' + (level === 'c1' ? 'c1-advanced' : 'b2-first') + '-speaking-part-3/#' + test.t3.id;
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
    try { var u = new URL(location.href); u.search = '?level=' + level + '&seed=' + seed; u.hash = '#step-' + s.id; history.replaceState(null, '', u.pathname + u.search + u.hash); } catch (e) { /* ignore */ }
  }

  function go(i) { si = Math.max(0, Math.min(steps.length - 1, i)); render(); }

  function start(newSeed) {
    if (newSeed || !seed) seed = Math.random().toString(36).slice(2, 8);
    test = buildTest(); steps = stepList();
    $('#mock-body').hidden = false; $('#mock-intro').hidden = true;
    $('#cand-a').disabled = false;
    $('#notes-a').value = ''; $('#notes-b').value = '';
    buildSheet();
    $('#total-note').textContent = P.FACTS[level].label + ' speaking test for two candidates: ' + P.FACTS[level].test + ' in the exam.';
    $('#mock-link').value = location.origin + location.pathname + '?level=' + level + '&seed=' + seed;
    var h = (location.hash || '').replace('#step-', ''), idx = -1;
    steps.forEach(function (s, k) { if (s.id === h) idx = k; });
    go(newSeed || idx < 0 ? 0 : idx);
  }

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
  $$('button[data-level]').forEach(function (b) { b.addEventListener('click', function () {
    level = b.getAttribute('data-level'); $$('button[data-level]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    body.setAttribute('data-level', level); if (test) { timer.stop(); location.hash = ''; start(true); }
  }); });
  $('#build-btn').addEventListener('click', function () { timer.stop(); location.hash = ''; start(true); });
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

  Promise.all([P.fetchJSON('/cambridge/practice/data/questions.json'), P.fetchJSON('/cambridge/practice/data/part4-links.json'), P.fetchJSON('/cambridge/part3/part3-tasks.json'), P.fetchJSON('/data/cambridge-part2.json')])
    .then(function (r) {
      Q = r[0]; LINKS = r[1]; T3 = r[2]; P2 = r[3];
      $$('button[data-level]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-level') === level)); });
      body.setAttribute('data-level', level);
      if (params.get('seed')) start(false);
    })
    .catch(function (err) { $('#mock-intro').textContent = 'Could not load the test data: ' + (err.message || err) + ' (open through a web server).'; $('#build-btn').disabled = true; });
})();
