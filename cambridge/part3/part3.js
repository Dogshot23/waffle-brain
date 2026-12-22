// Speaking Part 3 collaborative task practice. Data: /cambridge/part3/part3-tasks.json. Level comes from body[data-level].
(function () {
  'use strict';
  var L = window.WBLab, $ = L.$, $$ = L.$$, body = document.body;
  var params = new URLSearchParams(location.search);
  var student = params.get('view') === 'student';
  if (student) body.setAttribute('data-view', 'student');

  var data, level = body.getAttribute('data-level') || 'b2', task = null, phase = 'idle'; // idle | prep | discuss | decide | done
  var timeEl = $('#time'), bar = $('#bar'), labelEl = $('#phase-label'), statusEl = $('#status');
  var startBtn = $('#start-btn'), pauseBtn = $('#pause-btn'), nextBtn = $('#next-btn'), resetBtn = $('#reset-btn');
  var stage = $('#stage'), timerBox = $('#timer');
  var LABELS = { idle: 'Ready', prep: 'Read the task', discuss: 'Discuss together', decide: 'Decide together', done: 'Finished' };

  var timer = L.makeTimer({
    onTick: function (left, total) {
      timeEl.textContent = L.fmt(left);
      bar.style.setProperty('--p', total ? (left / total).toFixed(3) : 1);
    },
    onDone: function () { L.beep(phase === 'decide'); advance(true); }
  });

  function secsFor(p) { return p === 'prep' ? +$('#prep-select').value : p === 'discuss' ? data.timings.discussSeconds : data.timings.decideSeconds; }

  function setMode(m) {
    body.setAttribute('data-mode', m);
    $$('button[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === m)); });
  }

  function studentLink() { return location.origin + location.pathname + '?view=student#' + task.id; }

  function render() {
    var lv = data.levels[level];
    $('#task-eyebrow').textContent = lv.label + ' Part 3 (Cambridge-style practice)';
    $('#task-title').textContent = task.title;
    $('#examiner-line').textContent = lv.examinerLine;
    L.renderRing($('#ring'), task);
    $('#decision-q').textContent = task.decision;
    var hints = $('#hints'); hints.textContent = '';
    lv.interaction.forEach(function (h) { hints.appendChild(L.el('li', null, h)); });
    var lang = $('#lang'); lang.textContent = '';
    Object.keys(lv.usefulLanguage).forEach(function (k) {
      var d = L.el('div'); d.appendChild(L.el('h4', null, k));
      var ul = L.el('ul'); lv.usefulLanguage[k].forEach(function (s) { ul.appendChild(L.el('li', null, s)); });
      d.appendChild(ul); lang.appendChild(d);
    });
    var tn = $('#tnotes'); tn.textContent = '';
    task.teacherNotes.forEach(function (n) { tn.appendChild(L.el('li', null, n)); });
    var cv = $('#convo'); cv.textContent = '';
    task.example.forEach(function (t) { var li = L.el('li'); li.appendChild(L.el('b', null, 'Student ' + t[0] + ':')); li.appendChild(document.createTextNode(t[1])); cv.appendChild(li); });
    $('#timing-note').textContent = 'The timings follow what Cambridge publishes for this part: 15 seconds to read the question and the five ideas, about 2 minutes of discussion and about 1 minute to reach a decision (Cambridge handbooks for teachers and exam-format pages, read 22 December 2026). The reading time can be changed to 10 or 20 seconds if you want a gentler or tighter practice. Sources: cambridgeenglish.org/exams-and-tests/first/exam-format/ and cambridgeenglish.org/exams-and-tests/advanced/exam-format/.';
    $('#student-link').value = studentLink();
    reset();
  }

  function showPhase(p) {
    phase = p;
    labelEl.textContent = LABELS[p];
    $$('#phase-steps li').forEach(function (li) {
      var order = ['prep', 'discuss', 'decide'], i = order.indexOf(li.getAttribute('data-phase')), c = order.indexOf(p);
      li.classList.toggle('on', i === c); li.classList.toggle('done', p === 'done' || (c > -1 && i < c));
    });
    $('#decision-q').hidden = !(p === 'decide' || p === 'done');
    timerBox.classList.toggle('timeup', p === 'done');
    nextBtn.disabled = (p === 'idle' || p === 'done');
    pauseBtn.disabled = (p === 'idle' || p === 'done');
    pauseBtn.textContent = 'Pause';
  }
  function beginPhase(p) {
    showPhase(p);
    timer.start(secsFor(p));
    statusEl.textContent = LABELS[p] + '. ' + L.fmt(secsFor(p)) + '.';
    startBtn.textContent = 'Restart';
  }
  function advance() {
    var next = { prep: 'discuss', discuss: 'decide', decide: 'done' }[phase];
    if (!next) return;
    timer.stop();
    if (next === 'done') {
      showPhase('done'); timeEl.textContent = '0:00'; bar.style.setProperty('--p', 0);
      statusEl.textContent = 'Time is up. Task finished.'; startBtn.textContent = 'Start again'; return;
    }
    beginPhase(next);
  }
  function reset() {
    timer.stop(); showPhase('idle');
    timer.set(+$('#prep-select').value);
    startBtn.textContent = 'Start: reading time';
    statusEl.textContent = '';
  }

  startBtn.addEventListener('click', function () { timer.stop(); beginPhase('prep'); });
  pauseBtn.addEventListener('click', function () {
    if (timer.running) { timer.pause(); pauseBtn.textContent = 'Resume'; statusEl.textContent = 'Paused.'; }
    else { timer.resume(); pauseBtn.textContent = 'Pause'; statusEl.textContent = LABELS[phase] + '.'; }
  });
  nextBtn.addEventListener('click', advance);
  resetBtn.addEventListener('click', reset);
  $('#prep-select').addEventListener('change', function () { if (phase === 'idle') reset(); });

  // Full screen: Fullscreen API where available, plus a CSS full-page view as a fallback.
  var presentBtn = $('#present-btn');
  function present(on) {
    stage.classList.toggle('is-present', on); body.classList.toggle('present-open', on);
    presentBtn.textContent = on ? 'Exit full screen' : 'Full screen';
    if (on && stage.requestFullscreen) { stage.requestFullscreen().catch(function () { /* CSS view is enough */ }); }
    if (!on && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
  }
  presentBtn.addEventListener('click', function () { present(!stage.classList.contains('is-present')); });
  document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && stage.classList.contains('is-present')) present(false); });
  document.addEventListener('keydown', function (e) {
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key.toLowerCase();
    if (k === 'f') presentBtn.click();
    else if (k === 'escape' && stage.classList.contains('is-present')) present(false);
    else if (k === 's') startBtn.click();
    else if (k === 'p' && !pauseBtn.disabled) pauseBtn.click();
    else if (k === 'n' && !nextBtn.disabled) nextBtn.click();
    else if (k === 'r') reset();
  });

  $('#copy-btn').addEventListener('click', function () {
    var link = $('#student-link'), st = $('#copy-status');
    link.select();
    var ok = function () { st.textContent = 'Copied.'; };
    var no = function () { st.textContent = 'Select the link and copy it.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link.value).then(ok, no);
    else { try { document.execCommand('copy'); ok(); } catch (e) { no(); } }
  });

  function fillTasks() {
    var sel = $('#task-select'); sel.textContent = '';
    data.tasks.filter(function (t) { return t.level === level; }).forEach(function (t) {
      var o = L.el('option', null, t.title); o.value = t.id; sel.appendChild(o);
    });
  }
  function pick(id) {
    task = data.tasks.filter(function (x) { return x.id === id && x.level === level; })[0] || data.tasks.filter(function (x) { return x.level === level; })[0];
    level = task.level;
    $$('button[data-level]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-level') === level)); });
    fillTasks(); $('#task-select').value = task.id;
    if (!student) history.replaceState(null, '', '#' + task.id);
    render();
  }
  $$('button[data-level]').forEach(function (b) { b.addEventListener('click', function () { level = b.getAttribute('data-level'); pick(data.tasks.filter(function (x) { return x.level === level; })[0].id); }); });
  $$('button[data-mode]').forEach(function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); }); });
  $('#task-select').addEventListener('change', function (e) { pick(e.target.value); });
  window.addEventListener('hashchange', function () { var id = location.hash.slice(1); if (data && id && (!task || id !== task.id)) pick(id); });
  L.bindSound($('#sound-btn'));

  L.fetchJSON('/cambridge/part3/part3-tasks.json').then(function (d) {
    data = d;
    setMode(!student && params.get('mode') === 'guided' ? 'guided' : 'exam');
    if (student) { $$('.modebar, .lab-controls').forEach(function (e) { if (!e.querySelector('#student-link')) e.hidden = true; }); }
    var id = location.hash.slice(1);
    var ids = d.tasks.filter(function (t) { return t.level === level; }).map(function (t) { return t.id; });
    pick(ids.indexOf(id) > -1 ? id : ids[0]);
  }).catch(function (err) {
    $('#task-title').textContent = 'Could not load tasks';
    statusEl.textContent = String(err.message || err) + ' (please reload the page).';
  });
})();
