// Premium Part 3 practice. Same timer, ring and modes as the free Part 3 page; the task itself comes from the server and only if the pass allows it.
// Free generic language and timings: /cambridge/part3/part3-tasks.json. Task content: /.netlify/functions/premium-content (never stored in this file).
(function () {
  'use strict';
  var L = window.WBLab, S = window.WBPass, $ = L.$, $$ = L.$$, body = document.body;
  var params = new URLSearchParams(location.search);
  var scope = S.takeClassLink();
  var student = params.get('view') === 'student' || S.isClass();
  if (student) body.setAttribute('data-view', 'student');

  var gen, catalogue = [], level = 'b2', task = null, phase = 'idle', shareToken = '';
  var timeEl = $('#time'), bar = $('#bar'), labelEl = $('#phase-label'), statusEl = $('#status');
  var startBtn = $('#start-btn'), pauseBtn = $('#pause-btn'), nextBtn = $('#next-btn'), resetBtn = $('#reset-btn');
  var stage = $('#stage'), timerBox = $('#timer'), say = $('#pm-status');
  var LABELS = { idle: 'Ready', prep: 'Read the task', discuss: 'Discuss together', decide: 'Decide together', done: 'Finished' };

  var timer = L.makeTimer({
    onTick: function (left, total) { timeEl.textContent = L.fmt(left); bar.style.setProperty('--p', total ? (left / total).toFixed(3) : 1); },
    onDone: function () { L.beep(phase === 'decide'); advance(); }
  });
  function secsFor(p) { return p === 'prep' ? +$('#prep-select').value : p === 'discuss' ? gen.timings.discussSeconds : gen.timings.decideSeconds; }
  function setMode(m) { body.setAttribute('data-mode', m); $$('button[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === m)); }); }
  function list(el, arr) { el.textContent = ''; (arr || []).forEach(function (x) { el.appendChild(L.el('li', null, x)); }); }

  function render() {
    var lv = gen.levels[level];
    $('#task-eyebrow').textContent = lv.label + ' Part 3 (Cambridge-style practice)';
    $('#task-title').textContent = task.title;
    $('#examiner-line').textContent = lv.examinerLine;
    L.renderRing($('#ring'), task);
    $('#decision-q').textContent = task.decision;
    list($('#hints'), lv.interaction);
    list($('#task-lang'), task.usefulLanguage);
    var lang = $('#lang'); lang.textContent = '';
    Object.keys(lv.usefulLanguage).forEach(function (k) {
      var d = L.el('div'); d.appendChild(L.el('h4', null, k)); var ul = L.el('ul');
      lv.usefulLanguage[k].forEach(function (s) { ul.appendChild(L.el('li', null, s)); }); d.appendChild(ul); lang.appendChild(d);
    });
    var vb = $('#vocab'); vb.textContent = ''; (task.vocabulary || []).forEach(function (v) { vb.appendChild(L.el('li', null, v)); });
    $('#objective').textContent = task.objective ? 'Aim: ' + task.objective : '';
    list($('#tnotes'), task.teacherNotes);
    var cv = $('#convo'); cv.textContent = '';
    (task.example || []).forEach(function (t) { var li = L.el('li'); li.appendChild(L.el('b', null, 'Student ' + t[0] + ':')); li.appendChild(document.createTextNode(' ' + t[1])); cv.appendChild(li); });
    $('#example-note').textContent = task.exampleNote || 'An example only, not a model answer. Real discussions vary.';
    list($('#errors'), task.commonErrors);
    $('#assess').textContent = task.assessmentNotes || ''; $('#guidance-note').textContent = task.guidanceNote || '';
    var q = $('#p4q'); q.textContent = ''; (task.part4 || []).forEach(function (x) { q.appendChild(L.el('li', null, x)); });
    var mock = catalogue.filter(function (i) { return i.kind === 'mock' && i.title.indexOf(task.title) > -1; })[0];
    $('#mock-link').href = '/premium/mock/' + (mock ? '?pack=' + encodeURIComponent(mock.id) : '');
    $('#timing-note').textContent = 'The timings follow what Cambridge publishes for this part: about 15 seconds to read the question and the five ideas, about 2 minutes of discussion and about 1 minute to reach a decision. The reading time can be changed above.';
    resetShare(); reset();
  }

  function showPhase(p) {
    phase = p; labelEl.textContent = LABELS[p];
    $$('#phase-steps li').forEach(function (li) {
      var order = ['prep', 'discuss', 'decide'], i = order.indexOf(li.getAttribute('data-phase')), c = order.indexOf(p);
      li.classList.toggle('on', i === c); li.classList.toggle('done', p === 'done' || (c > -1 && i < c));
    });
    $('#decision-q').hidden = !(p === 'decide' || p === 'done');
    timerBox.classList.toggle('timeup', p === 'done');
    nextBtn.disabled = (p === 'idle' || p === 'done'); pauseBtn.disabled = (p === 'idle' || p === 'done'); pauseBtn.textContent = 'Pause';
  }
  function beginPhase(p) { showPhase(p); timer.start(secsFor(p)); statusEl.textContent = LABELS[p] + '. ' + L.fmt(secsFor(p)) + '.'; startBtn.textContent = 'Restart'; }
  function advance() {
    var next = { prep: 'discuss', discuss: 'decide', decide: 'done' }[phase]; if (!next) return;
    timer.stop();
    if (next === 'done') { showPhase('done'); timeEl.textContent = '0:00'; bar.style.setProperty('--p', 0); statusEl.textContent = 'Time is up. Task finished.'; startBtn.textContent = 'Start again'; return; }
    beginPhase(next);
  }
  function reset() { timer.stop(); showPhase('idle'); timer.set(+$('#prep-select').value); startBtn.textContent = 'Start: reading time'; statusEl.textContent = ''; }

  startBtn.addEventListener('click', function () { timer.stop(); beginPhase('prep'); });
  pauseBtn.addEventListener('click', function () {
    if (timer.running) { timer.pause(); pauseBtn.textContent = 'Resume'; statusEl.textContent = 'Paused.'; }
    else { timer.resume(); pauseBtn.textContent = 'Pause'; statusEl.textContent = LABELS[phase] + '.'; }
  });
  nextBtn.addEventListener('click', advance); resetBtn.addEventListener('click', reset);
  $('#prep-select').addEventListener('change', function () { if (phase === 'idle') reset(); });

  var presentBtn = $('#present-btn');
  function present(on) {
    stage.classList.toggle('is-present', on); body.classList.toggle('present-open', on); presentBtn.textContent = on ? 'Exit full screen' : 'Full screen';
    if (on && stage.requestFullscreen) { try { var r = stage.requestFullscreen(); if (r && r.catch) r.catch(function () { /* CSS view is enough */ }); } catch (e) { /* overlay only */ } }
    if (!on && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
  }
  presentBtn.addEventListener('click', function () { present(!stage.classList.contains('is-present')); });
  document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && stage.classList.contains('is-present')) present(false); });
  document.addEventListener('keydown', function (e) {
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.ctrlKey || e.metaKey || e.altKey || !task) return;
    var k = e.key.toLowerCase();
    if (k === 'f') presentBtn.click(); else if (k === 'escape' && stage.classList.contains('is-present')) present(false);
    else if (k === 's') startBtn.click(); else if (k === 'p' && !pauseBtn.disabled) pauseBtn.click(); else if (k === 'n' && !nextBtn.disabled) nextBtn.click(); else if (k === 'r') reset();
  });

  // ----- student link (creator only) -----
  function resetShare() { shareToken = ''; ['student-link', 'copy-btn', 'revoke-btn'].forEach(function (i) { $('#' + i).hidden = true; }); $('#share-note').textContent = ''; $('#share-btn').hidden = !S.isOwner() || !!task.free; if (task.free) $('#share-note').textContent = 'This free sample needs no link: it is open to everyone.'; }
  $('#share-btn').addEventListener('click', function () {
    S.share(task.id).then(function (r) {
      if (r.status !== 200) { $('#share-note').textContent = 'Could not make a link. Unlock again on the Premium page.'; return; }
      shareToken = r.body.token;
      $('#student-link').value = location.origin + '/premium/part3/?view=student#c=' + r.body.token;
      ['student-link', 'copy-btn', 'revoke-btn'].forEach(function (i) { $('#' + i).hidden = false; });
      $('#share-note').textContent = 'Works until ' + new Date(r.body.expiresAt * 1000).toLocaleDateString('en-GB') + '. Anyone with this link can open this one task.';
    });
  });
  $('#copy-btn').addEventListener('click', function () {
    var link = $('#student-link'), st = $('#copy-status'); link.select();
    var ok = function () { st.textContent = 'Copied.'; }, no = function () { st.textContent = 'Select the link and copy it.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link.value).then(ok, no); else { try { document.execCommand('copy'); ok(); } catch (e) { no(); } }
  });
  $('#revoke-btn').addEventListener('click', function () {
    if (!shareToken) return;
    S.api('premium-revoke', { method: 'POST', headers: S.headers(S.owner.token), body: JSON.stringify({ token: shareToken }) }).then(function (r) {
      $('#share-note').textContent = r.status === 200 ? 'That student link is switched off.' : 'Could not switch it off. Please try again.';
      if (r.status === 200) ['student-link', 'copy-btn', 'revoke-btn'].forEach(function (i) { $('#' + i).hidden = true; });
    });
  });

  // ----- loading -----
  function short(t) { return t.length > 34 ? t.slice(0, 33) + '\u2026' : t; }       // very long option text can make a phone page scroll sideways in some browsers
  function tasksFor(lv) { return catalogue.filter(function (t) { return t.kind === 'task' && t.level === lv; }); }
  function fillTasks() {
    var sel = $('#task-select'); sel.textContent = '';
    tasksFor(level).forEach(function (t) { var o = L.el('option', null, short((t.free ? 'Free sample: ' : '') + t.title)); o.value = t.id; sel.appendChild(o); });
  }
  function locked(msg) { $('#pm-body').hidden = true; $('#pm-locked').hidden = false; $('#pm-locked-msg').textContent = msg; task = null; timer.stop(); }
  function pick(id) {
    var meta = catalogue.filter(function (x) { return x.id === id && x.kind === 'task'; })[0] || tasksFor(level)[0];
    if (!meta) { locked('No tasks were found.'); return; }
    level = meta.level; $$('button[data-level]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-level') === level)); });
    body.setAttribute('data-level', level); fillTasks(); $('#task-select').value = meta.id;
    S.item(meta.id).then(function (r) {
      if (r.status !== 200) { locked(S.why(r)); return; }
      task = r.body; task.free = !!meta.free; $('#pm-locked').hidden = true; $('#pm-body').hidden = false;
      try { history.replaceState(null, '', location.pathname + location.search + '#' + meta.id); } catch (e) { /* ignore */ }
      render();
    });
  }
  $$('button[data-level]').forEach(function (b) { b.addEventListener('click', function () { level = b.getAttribute('data-level'); var f = tasksFor(level)[0]; if (f) pick(f.id); }); });
  $$('button[data-mode]').forEach(function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); }); });
  $('#task-select').addEventListener('change', function (e) { pick(e.target.value); });
  window.addEventListener('hashchange', function () { var id = location.hash.slice(1); if (catalogue.length && id && (!task || id !== task.id) && !/^c=/.test(id)) pick(id); });
  L.bindSound($('#sound-btn'));

  setMode(!student && params.get('mode') === 'guided' ? 'guided' : 'exam');
  if (student) { $('#task-select').parentNode.hidden = true; $$('button[data-level]').forEach(function (b) { b.parentNode.hidden = true; }); }
  Promise.all([L.fetchJSON('/cambridge/part3/part3-tasks.json'), S.refresh().then(function () { return S.list(); })]).then(function (r) {
    gen = r[0]; catalogue = r[1];
    if (S.notice) say.textContent = S.notice;
    var id = scope || location.hash.slice(1);
    if (!catalogue.length) { locked('Premium tasks could not be loaded. Please reload the page.'); return; }
    pick(id);
  }).catch(function (err) { locked('Could not load this page: ' + (err.message || err) + '. Please reload.'); });
})();
