// Premium Part 2 photograph practice (B2 pairs, C1 trios). Timer, modes, enlarge and student sharing mirror the free Part 2 and Premium Part 3 pages.
// The photographs and every word of the task come from the server ONLY if the pass allows it (premium-content, ?img=). Nothing paid is stored in this file.
(function () {
  'use strict';
  var L = window.WBLab, S = window.WBPass, $ = L.$, $$ = L.$$, body = document.body;
  var params = new URLSearchParams(location.search);
  var scope = S.takeClassLink();
  var student = params.get('view') === 'student' || S.isClass();
  if (student) body.setAttribute('data-view', 'student');

  var catalogue = [], level = 'b2', task = null, preset = 'long', shareToken = '', chosen = [], largeCache = {};
  var SECS = { long: 60, partner: 30 }, LABEL = { long: 'Long turn', partner: 'Partner comment' };
  var timeEl = $('#time'), bar = $('#bar'), labelEl = $('#phase-label'), statusEl = $('#status');
  var startBtn = $('#start-btn'), pauseBtn = $('#pause-btn'), resetBtn = $('#reset-btn'), stage = $('#stage'), timerBox = $('#timer'), say = $('#pm-status');
  var partnerBtn = $('#partner-btn'), partnerQ = $('#partner-q'), started = false;

  var timer = L.makeTimer({
    onTick: function (left, total) { timeEl.textContent = L.fmt(left); bar.style.setProperty('--p', total ? (left / total).toFixed(3) : 1); },
    onDone: function () {
      L.beep(true); timerBox.classList.add('timeup'); labelEl.textContent = 'Time is up'; statusEl.textContent = 'Time is up.';
      pauseBtn.disabled = true; startBtn.textContent = 'Start again'; started = false;
    }
  });
  function setMode(m) { body.setAttribute('data-mode', m); $$('button[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === m)); }); }
  function list(el, arr) { el.textContent = ''; (arr || []).forEach(function (x) { el.appendChild(L.el('li', null, x)); }); }
  function setPreset(p) {
    preset = p; $$('button[data-preset]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-preset') === p)); });
    reset();
  }
  function reset() {
    timer.stop(); started = false; timer.set(SECS[preset]); timerBox.classList.remove('timeup'); labelEl.textContent = LABEL[preset];
    startBtn.textContent = 'Start timer'; pauseBtn.disabled = true; pauseBtn.textContent = 'Pause'; statusEl.textContent = '';
  }
  function toggleTimer() {
    if (!started) { if (!stage.classList.contains('is-present')) try { stage.scrollIntoView({ block: 'start' }); } catch (e) { /* keep the page where it is */ } timerBox.classList.remove('timeup'); labelEl.textContent = LABEL[preset]; timer.start(SECS[preset]); started = true; startBtn.textContent = 'Restart'; pauseBtn.disabled = false; pauseBtn.textContent = 'Pause'; statusEl.textContent = LABEL[preset] + ' started. ' + L.fmt(SECS[preset]) + '.'; }
    else if (!pauseBtn.disabled) pauseBtn.click();
  }
  startBtn.addEventListener('click', function () { started = false; toggleTimer(); });
  pauseBtn.addEventListener('click', function () {
    if (timer.running) { timer.pause(); pauseBtn.textContent = 'Resume'; statusEl.textContent = 'Paused.'; }
    else { timer.resume(); pauseBtn.textContent = 'Pause'; statusEl.textContent = LABEL[preset] + '.'; }
  });
  resetBtn.addEventListener('click', reset);
  $$('button[data-preset]').forEach(function (b) { b.addEventListener('click', function () { setPreset(b.getAttribute('data-preset')); }); });

  function showPartner(on) { partnerQ.hidden = !on; partnerBtn.setAttribute('aria-expanded', String(on)); partnerBtn.textContent = on ? 'Hide the partner question' : 'Show the partner question'; }
  partnerBtn.addEventListener('click', function () { showPartner(partnerQ.hidden); });

  // ----- photographs (each one is fetched from the server as a data: image; the larger one only when it is enlarged) -----
  var lb = $('#lightbox'), lbImg = $('#lightbox-img');
  function enlarge(im, btn) {
    var big = largeCache[task.id + im.k];
    function open(src) { lbImg.src = src; lbImg.alt = im.alt; if (lb.showModal) lb.showModal(); else lb.setAttribute('open', ''); }
    if (big) { open(big); return; }
    btn.setAttribute('aria-busy', 'true');
    S.image(task.id, im.k, 'lg').then(function (r) { btn.removeAttribute('aria-busy'); if (r.status === 200) { largeCache[task.id + im.k] = r.body.src; open(r.body.src); } else say.textContent = 'The larger photograph could not be loaded. Please try again.'; });
  }
  function buildPhotos() {
    var ul = $('#photos'); ul.textContent = ''; ul.className = 'photos photos-' + task.images.length;
    task.images.forEach(function (im, i) {
      var li = L.el('li', 'photo'), btn = L.el('button', 'photo-btn'), ph = L.el('div', 'photo-img photo-wait', 'Loading photograph ' + (i + 1) + '\u2026');
      btn.type = 'button'; btn.setAttribute('aria-label', 'Enlarge ' + im.label.toLowerCase()); btn.appendChild(ph);
      btn.addEventListener('click', function () { enlarge(im, btn); });
      li.appendChild(btn); li.appendChild(L.el('span', 'photo-label', String(i + 1))); li.lastChild.setAttribute('aria-hidden', 'true');
      if (task.pick) {
        var lab = L.el('label', 'photo-pick not-in-present'), cb = L.el('input'); cb.type = 'checkbox'; cb.setAttribute('data-k', String(i));
        lab.appendChild(cb); lab.appendChild(document.createTextNode(' Choose picture ' + (i + 1))); li.appendChild(lab);
        cb.addEventListener('change', function () { pickToggle(i, cb); });
      }
      ul.appendChild(li);
      (function (idx, button, holder) {
        S.image(task.id, im.k, 'std').then(function (r) {
          if (!task || task.images[idx] !== im) return;
          if (r.status !== 200) { holder.textContent = 'This photograph could not be loaded. Please reload the page.'; return; }
          var img = L.el('img', 'photo-img'); img.alt = im.alt; img.decoding = 'async'; img.width = 1200; img.height = 800; img.src = r.body.src;
          button.replaceChild(img, holder);
        });
      })(i, btn, ph);
    });
    chosen = []; refreshPick();
  }
  function pickToggle(i, cb) {
    var at = chosen.indexOf(i);
    if (cb.checked) { if (at < 0) chosen.push(i); if (chosen.length > task.pick) { var drop = chosen.shift(); var dc = $('input[data-k="' + drop + '"]'); if (dc) dc.checked = false; } }
    else if (at > -1) chosen.splice(at, 1);
    refreshPick();
  }
  function refreshPick() {
    if (!task || !task.pick) { $('#pick-help').hidden = true; return; }
    var help = $('#pick-help'); help.hidden = false;
    help.textContent = chosen.length === 0 ? 'Choose two of the three pictures to compare (tick them below), then start the timer.'
      : chosen.length === 1 ? 'You have chosen picture ' + (chosen[0] + 1) + '. Choose one more.'
      : 'You are comparing pictures ' + (Math.min(chosen[0], chosen[1]) + 1) + ' and ' + (Math.max(chosen[0], chosen[1]) + 1) + '.';
    $$('#photos .photo').forEach(function (li, i) { li.classList.toggle('is-chosen', chosen.indexOf(i) > -1); li.classList.toggle('is-left', chosen.length === 2 && chosen.indexOf(i) < 0); });
  }

  function render() {
    var c1 = task.level === 'c1';
    $('#task-eyebrow').textContent = (c1 ? 'C1 Advanced' : 'B2 First') + ' Part 2 (Cambridge-style photograph practice)';
    $('#task-title').textContent = task.theme;
    $('#examiner-line').textContent = task.examinerInstruction;
    $('#q-intro').textContent = c1 ? 'Compare two of the pictures.' : 'Compare the photographs.';
    list($('#q-list'), task.questions); $('#q-list').classList.toggle('single', task.questions.length === 1);
    buildPhotos();
    partnerQ.textContent = task.partnerQuestion; showPartner(false);
    list($('#noticing'), task.noticing);
    var pl = $('#pairs'); pl.textContent = ''; (task.pairs || []).forEach(function (p) { pl.appendChild(L.el('li', null, 'Pictures ' + (p.a.charCodeAt(0) - 96) + ' and ' + (p.b.charCodeAt(0) - 96) + ': ' + p.note)); });
    var plan = c1 ? ['about 10 seconds: choose two pictures and say why in one sentence.', 'about 25 seconds: compare them and answer the first question.', 'about 20 seconds: answer the second question.', 'until time is up: add a further idea, a different possibility or a link to the third picture.']
      : ['about 10 seconds: say in one sentence how the photographs are different.', 'about 25 seconds: compare them and give reasons.', 'about 20 seconds: answer the question.', 'until time is up: add another reason or possibility.'];
    list($('#plan'), plan);
    var lang = $('#lang'); lang.textContent = '';
    task.expressions.forEach(function (g) { var d = L.el('div'); d.appendChild(L.el('h4', null, g.group)); var ul = L.el('ul'); g.items.forEach(function (s) { ul.appendChild(L.el('li', null, s)); }); d.appendChild(ul); lang.appendChild(d); });
    list($('#scaffolds'), task.scaffolds);
    var vb = $('#vocab'); vb.textContent = ''; (task.vocabulary || []).forEach(function (v) { vb.appendChild(L.el('li', null, v)); });
    list($('#keepgoing'), task.keepGoing);
    list($('#tnotes'), task.teacherNotes);
    $('#model').textContent = task.modelAnswer; $('#pmodel').textContent = task.modelPartnerAnswer;
    $('#model-note').textContent = 'One possible answer written by AI for this task, not an examiner mark scheme and not the only correct answer. Learners should say what they really think.';
    list($('#errors'), task.commonErrors); list($('#ext'), task.extensionQuestions);
    $('#timing-note').textContent = c1 ? 'In the Cambridge C1 Advanced test each candidate speaks for about one minute about two of three pictures, and the other candidate comments for about 30 seconds. Exact timings in the real exam may differ.'
      : 'In the Cambridge B2 First test each candidate speaks for about one minute about two photographs, and the other candidate answers a short question for about 30 seconds. Exact timings in the real exam may differ.';
    $('#img-ack').textContent = task.ack || '';
    resetShare(); reset();
  }

  // ----- full screen -----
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
    else if (k === 't') toggleTimer(); else if (k === 'r') reset(); else if (k === 'p') partnerBtn.click();
    else if (k === 'g' && !student) setMode(body.getAttribute('data-mode') === 'guided' ? 'exam' : 'guided');
  });

  // ----- student link (creator only) -----
  function resetShare() {
    shareToken = ''; ['student-link', 'copy-btn', 'revoke-btn'].forEach(function (i) { $('#' + i).hidden = true; }); $('#share-note').textContent = '';
    $('#share-btn').hidden = !S.isOwner() || !!task.free;
    if (task.free) $('#share-note').textContent = 'This free sample needs no pass: share its web address as it is.';
  }
  $('#share-btn').addEventListener('click', function () {
    S.share(task.id).then(function (r) {
      if (r.status !== 200) { $('#share-note').textContent = 'Could not make a link. Unlock again on the Premium page.'; return; }
      shareToken = r.body.token;
      $('#student-link').value = location.origin + '/premium/part2/?view=student#c=' + r.body.token;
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
  function short(t) { return t.length > 34 ? t.slice(0, 33) + '\u2026' : t; }
  function tasksFor(lv) { return catalogue.filter(function (t) { return t.kind === 'part2' && t.level === lv; }); }
  function fillTasks() {
    var sel = $('#task-select'); sel.textContent = '';
    tasksFor(level).forEach(function (t) { var o = L.el('option', null, short((t.free ? 'Free sample: ' : '') + t.title)); o.value = t.id; sel.appendChild(o); });
  }
  function locked(msg) { $('#pm-body').hidden = true; $('#pm-locked').hidden = false; $('#pm-locked-msg').textContent = msg; task = null; timer.stop(); }
  function pick(id) {
    var meta = catalogue.filter(function (x) { return x.id === id && x.kind === 'part2'; })[0] || tasksFor(level)[0];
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
  if (student) { $('#task-select').parentNode.hidden = true; $$('button[data-level]').forEach(function (b) { b.parentNode.hidden = true; }); $$('button[data-mode]').forEach(function (b) { b.parentNode.hidden = true; }); }
  S.refresh().then(function () { return S.list(); }).then(function (cat) {
    catalogue = cat;
    if (S.notice) say.textContent = S.notice;
    var id = scope || location.hash.slice(1);
    if (!catalogue.length) { locked('Premium tasks could not be loaded. Please reload the page.'); return; }
    pick(id);
  }).catch(function (err) { locked('Could not load this page: ' + (err.message || err) + '. Please reload.'); });
})();
