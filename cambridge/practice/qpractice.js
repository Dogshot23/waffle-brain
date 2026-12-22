// Speaking Part 1 (interview) and Part 4 (discussion) question practice.
// Page type comes from body[data-part] = "1" | "4". Data: data/questions.json, data/part4-links.json,
// optional data/bank-extra.json (content bank import; ignored if missing or invalid).
// Share links: #<question-id> (exact question) or #task-<part3 id> (Part 4 questions linked to a Part 3 task).
(function () {
  'use strict';
  var P = window.WBP, $ = P.$, $$ = P.$$, body = document.body;
  var PART = body.getAttribute('data-part') === '4' ? 4 : 1;
  var params = new URLSearchParams(location.search);
  var student = params.get('view') === 'student';
  if (student) body.setAttribute('data-view', 'student');

  var data, links, bank, p3;
  var level = params.get('level') === 'c1' ? 'c1' : 'b2';
  var topic = 'all';
  var mode = 'exam';
  var bag = [], hist = [], pos = -1, pool = [];
  var timerKind = 'part';   // 'part' = whole part (exam length), 'answer' = per answer
  var phaseDone = false;

  var timeEl = $('#time'), barEl = $('#bar'), labelEl = $('#phase-label'), statusEl = $('#status');
  var startBtn = $('#start-btn'), pauseBtn = $('#pause-btn'), resetBtn = $('#reset-btn');
  var prevBtn = $('#prev-q'), nextBtn = $('#next-q');
  var stage = $('#stage'), timerBox = $('#timer');

  function partSecs() { return PART === 1 ? P.FACTS[level].p1 : P.FACTS[level].p4; }
  function answerSecs() { return +$('#secs-select').value; }
  function totalSecs() { return timerKind === 'part' ? partSecs() : answerSecs(); }

  var timer = P.makeTimer({
    onTick: function (left, total) { timeEl.textContent = P.fmt(left); barEl.style.setProperty('--p', total ? (left / total).toFixed(3) : 1); },
    onDone: function () {
      P.beep(true); phaseDone = true; labelEl.textContent = 'Time is up'; timerBox.classList.add('timeup');
      pauseBtn.disabled = true; pauseBtn.textContent = 'Pause'; startBtn.textContent = 'Start again';
      P.say(timerKind === 'part' ? 'Time is up. In the exam the examiner would now thank you and end this part.' : 'Time is up for this answer.');
    }
  });

  function resetTimer(keepLabel) {
    timer.set(totalSecs()); phaseDone = false; timerBox.classList.remove('timeup');
    startBtn.textContent = 'Start timer'; pauseBtn.disabled = true; pauseBtn.textContent = 'Pause';
    if (!keepLabel) labelEl.textContent = 'Ready';
  }

  // ---- data -------------------------------------------------------
  function validBank(b) { return b && b.schema === 'wb-practice-bank-extra-v1' && Array.isArray(b.items); }
  function themeLabel(id) { var t = data.themes.filter(function (x) { return x.id === id; })[0]; return t ? t.label : id; }

  function allQuestions() {
    var out = [];
    data.themes.forEach(function (t) {
      var src = t[level]; var arr = PART === 1 ? src.p1 : src.p4;
      arr.forEach(function (text, i) {
        out.push({ id: level + '-p' + PART + '-' + t.id + '-' + (i + 1), text: text, theme: t.label, themeId: t.id, words: src.words, follow: [], note: '' });
      });
    });
    if (PART === 4) {
      Object.keys(links.links).forEach(function (tid) {
        if (tid.indexOf(level + '-') !== 0) return;
        links.links[tid].questions.forEach(function (text, i) {
          out.push({ id: tid + '-q' + (i + 1), text: text, theme: links.links[tid].theme, themeId: 'task-' + tid, words: [], follow: [], note: '', task: tid });
        });
      });
    }
    if (validBank(bank)) {
      bank.items.forEach(function (it) {
        if (it.level !== level || it.part !== PART || !it.text) return;
        out.push({ id: it.id, text: it.text, theme: it.theme, themeId: 'bank-' + it.themeId, words: [], follow: it.follow || [], note: it.note || '', lang: it.language || [], bank: true });
      });
    }
    return out;
  }
  var ALL = [];

  function poolFor(tp) {
    if (tp === 'all') return ALL.filter(function (q) { return !q.task; });
    return ALL.filter(function (q) { return q.themeId === tp; });
  }

  function fillTopics() {
    var sel = $('#topic-select'); sel.textContent = '';
    function add(parent, v, t) { var o = P.el('option', null, t); o.value = v; parent.appendChild(o); }
    add(sel, 'all', 'All themes');
    var g = P.el('optgroup'); g.label = 'Themes';
    data.themes.forEach(function (t) { add(g, t.id, t.label); }); sel.appendChild(g);
    var bankThemes = {};
    ALL.forEach(function (q) { if (q.bank) bankThemes[q.themeId] = q.theme; });
    var bk = Object.keys(bankThemes);
    if (bk.length) { var g3 = P.el('optgroup'); g3.label = 'More themes (content bank)'; bk.forEach(function (k) { add(g3, k, bankThemes[k]); }); sel.appendChild(g3); }
    if (PART === 4) {
      var g2 = P.el('optgroup'); g2.label = 'Follows a Part 3 task';
      p3.tasks.filter(function (t) { return t.level === level && links.links[t.id]; }).forEach(function (t) { add(g2, 'task-' + t.id, 'Part 3: ' + t.title); });
      sel.appendChild(g2);
    }
    sel.value = topic;
    if (sel.value !== topic) { topic = 'all'; sel.value = 'all'; }
  }

  // ---- deck (shuffle bag + history) --------------------------------
  function refill(avoidId) {
    bag = P.shuffle(pool);
    if (avoidId && bag.length > 1 && bag[0].id === avoidId) { var s = bag.shift(); bag.push(s); }
  }
  function drawNew() {
    var last = hist.length ? hist[hist.length - 1].id : null;
    if (!bag.length) refill(last);
    return bag.shift();
  }
  function setPool(keepCurrent) {
    pool = poolFor(topic);
    var cur = keepCurrent && pos >= 0 ? hist[pos] : null;
    hist = []; pos = -1; bag = [];
    refill(null);
    if (cur && pool.some(function (q) { return q.id === cur.id; })) { bag = bag.filter(function (q) { return q.id !== cur.id; }); hist.push(cur); pos = 0; }
  }

  // ---- show a question ---------------------------------------------
  function speaker(i) { return i % 2 === 0 ? 'A' : 'B'; }
  function candName(c) { return (c === 'A' ? $('#name-a').value.trim() : $('#name-b').value.trim()) || ('Candidate ' + c); }

  function show(q, push) {
    if (push) { hist = hist.slice(0, pos + 1); hist.push(q); pos = hist.length - 1; }
    var who = speaker(pos), other = who === 'A' ? 'B' : 'A';
    $('#q-theme').textContent = q.theme;
    $('#q-text').textContent = q.text;
    var role = $('#role');
    role.textContent = PART === 1 ? 'Ask ' + candName(who) : 'Ask ' + candName(who) + ', then ' + candName(other);
    role.setAttribute('data-who', who);
    $('#q-count').textContent = 'Question ' + (pos + 1) + (pool.length ? ' · ' + pool.length + ' in this set' : '');
    prevBtn.disabled = pos <= 0;
    try { history.replaceState(null, '', location.pathname + location.search + '#' + q.id); } catch (e) { /* ignore */ }
    renderTeacher(q, who, other);
    renderGuided(q);
    $('#student-link').value = studentLink(q);
    if (timerKind === 'answer') { resetTimer(false); }
    else if (!timer.running && !phaseDone) { labelEl.textContent = 'Ready'; }
    P.say('Question ' + (pos + 1) + '. ' + role.textContent + '. ' + q.text);
  }

  function renderTeacher(q, who, other) {
    var ul = $('#follow-list'); ul.textContent = '';
    var f = (q.follow && q.follow.length) ? q.follow : [];
    var gen = data.followUps[level].map(function (s) { return s.replace('{other}', candName(other)); });
    f.concat(gen).slice(0, 4).forEach(function (s) { ul.appendChild(P.el('li', null, s)); });
    $('#tnote').textContent = q.note || (PART === 1
      ? 'Ask the question, wait for the answer, and use at most one follow-up if the answer is very short. Then move to the other candidate.'
      : 'Ask the first candidate, then invite the other to join in. You do not need to ask every question; move on when the discussion has run its course.');
  }

  function renderGuided(q) {
    var sup = data.support[level]['p' + PART];
    var tips = $('#tips'); tips.textContent = '';
    sup.tips.forEach(function (s) { tips.appendChild(P.el('li', null, s)); });
    var lang = $('#lang'); lang.textContent = '';
    Object.keys(sup.language).forEach(function (k) {
      var d = P.el('div'); d.appendChild(P.el('h4', null, k));
      var ul = P.el('ul'); sup.language[k].forEach(function (s) { ul.appendChild(P.el('li', null, s)); });
      d.appendChild(ul); lang.appendChild(d);
    });
    var w = $('#words'); w.textContent = '';
    var wl = (q.words && q.words.length) ? q.words : (q.lang || []);
    $('#words-wrap').hidden = !wl.length;
    wl.forEach(function (s) { w.appendChild(P.el('li', null, s)); });
  }

  function studentLink(q) { return location.origin + location.pathname + '?view=student&level=' + level + '#' + q.id; }

  function next() {
    if (!pool.length) return;
    if (pos < hist.length - 1) { pos++; show(hist[pos], false); return; }
    show(drawNew(), true);
  }
  function prev() { if (pos > 0) { pos--; show(hist[pos], false); } }

  // ---- timer buttons (separate from the navigation buttons) ----------
  function startPause() {
    if (timer.running) { timer.pause(); pauseBtn.textContent = 'Resume'; labelEl.textContent = 'Paused'; P.say('Paused.'); return; }
    if (!timer.running && timer.left > 0 && timer.left < timer.total && !phaseDone) { timer.resume(); pauseBtn.textContent = 'Pause'; labelEl.textContent = 'Speaking'; P.say('Timer running.'); return; }
    timerBox.classList.remove('timeup'); phaseDone = false; timer.set(totalSecs());
    timer.start(); startBtn.textContent = 'Restart timer'; pauseBtn.disabled = false; pauseBtn.textContent = 'Pause'; labelEl.textContent = 'Speaking'; P.say('Timer started.');
  }
  startBtn.addEventListener('click', function () {
    timerBox.classList.remove('timeup'); phaseDone = false; timer.set(totalSecs()); timer.start();
    startBtn.textContent = 'Restart timer'; pauseBtn.disabled = false; pauseBtn.textContent = 'Pause'; labelEl.textContent = 'Speaking'; P.say('Timer started.');
  });
  pauseBtn.addEventListener('click', function () {
    if (timer.running) { timer.pause(); pauseBtn.textContent = 'Resume'; labelEl.textContent = 'Paused'; P.say('Paused.'); }
    else if (timer.left > 0) { timer.resume(); pauseBtn.textContent = 'Pause'; labelEl.textContent = 'Speaking'; P.say('Timer running.'); }
  });
  resetBtn.addEventListener('click', function () { resetTimer(); P.say('Timer reset.'); });
  nextBtn.addEventListener('click', next);
  prevBtn.addEventListener('click', prev);

  // ---- controls ------------------------------------------------------
  function setLevel(l) {
    level = l;
    $$('button[data-level]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-level') === l)); });
    body.setAttribute('data-level', l);
    $('#eyebrow').textContent = P.FACTS[l].label + ' Part ' + PART + ' (Cambridge-style practice)';
    ALL = allQuestions();
    if (topic.indexOf('task-') === 0 && topic.indexOf('task-' + l + '-') !== 0) topic = 'all';
    fillTopics(); setPool(false);
    timerNote(); resetTimer();
    show(drawNew(), true);
  }
  function timerNote() {
    var f = P.FACTS[level];
    $('#timer-note').textContent = PART === 1
      ? 'Part timer: 2 minutes, the length Cambridge gives for Part 1. Answer timer: a practice setting for one answer; the examiner would not time each answer.'
      : 'Part timer: ' + f.p4label + ', the length of Part 4 for ' + f.label + '. Answer timer: a practice setting for one answer.';
    var sel = $('#secs-select');
    var opts = PART === 1 ? [[20, '20 seconds'], [30, '30 seconds'], [45, '45 seconds']] : [[30, '30 seconds'], [45, '45 seconds'], [60, '1 minute']];
    var cur = +sel.value || (PART === 1 ? 30 : 45); sel.textContent = '';
    opts.forEach(function (o) { var e = P.el('option', null, o[1]); e.value = o[0]; sel.appendChild(e); });
    sel.value = String(cur); if (sel.value !== String(cur)) sel.value = String(opts[1][0]);
  }
  $$('button[data-level]').forEach(function (b) { b.addEventListener('click', function () { if (b.getAttribute('data-level') !== level) setLevel(b.getAttribute('data-level')); }); });
  $('#topic-select').addEventListener('change', function () { topic = this.value; setPool(false); show(drawNew(), true); });
  $('#timer-kind').addEventListener('change', function () { timerKind = this.value; $('#secs-wrap').hidden = timerKind !== 'answer'; resetTimer(); });
  $('#secs-select').addEventListener('change', function () { if (!timer.running) resetTimer(true); });
  $('#name-a').addEventListener('input', function () { if (pos >= 0) show(hist[pos], false); });
  $('#name-b').addEventListener('input', function () { if (pos >= 0) show(hist[pos], false); });
  P.bindSound($('#sound-btn'));

  function setMode(m) {
    mode = m; body.setAttribute('data-mode', m);
    try { sessionStorage.setItem('wb_cam_mode', m); } catch (e) { /* not saved */ }
    $$('button[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === m)); });
  }
  $$('button[data-mode]').forEach(function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); }); });

  var pres = P.presenter(stage, $('#present-btn'));
  $('#copy-btn').addEventListener('click', function () {
    P.copy($('#student-link').value, function (ok) { var st = $('#copy-status'); st.textContent = ok ? 'Student link copied.' : 'Select the link and copy it.'; });
  });

  var keyCtl = P.keys({
    n: next, b: prev, s: startPause, r: function () { resetBtn.click(); },
    f: function () { pres.toggle(); }, g: function () { setMode(mode === 'guided' ? 'exam' : 'guided'); },
    c: function () { $('#copy-btn').click(); },
    Escape: function () { pres.off(); }
  });
  void keyCtl;

  // ---- start ---------------------------------------------------------
  function fromHash() {
    var h = decodeURIComponent((location.hash || '').slice(1));
    if (!h) return false;
    if (h.indexOf('task-') === 0 && PART === 4) {
      var tid = h.slice(5);
      if (!links.links[tid]) return false;
      if (tid.indexOf('c1-') === 0 && level !== 'c1') level = 'c1'; else if (tid.indexOf('b2-') === 0 && level !== 'b2') level = 'b2';
      topic = h; return 'topic';
    }
    return h;
  }

  function init() {
    ALL = [];
    var hv = fromHash();
    // the id may belong to the other level: work out the level from the id prefix (b2-/c1-/bank id)
    if (typeof hv === 'string' && hv !== 'topic') {
      if (/^c1-/i.test(hv) || /^c1-(int|dis)/i.test(hv)) level = 'c1'; else if (/^b2-/i.test(hv)) level = 'b2';
    }
    setMode((function () { var p = params.get('mode'); if (p === 'guided' || p === 'exam') return p; if (student) return 'exam'; try { return sessionStorage.getItem('wb_cam_mode') === 'guided' ? 'guided' : 'exam'; } catch (e) { return 'exam'; } })());
    $$('button[data-level]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-level') === level)); });
    body.setAttribute('data-level', level);
    $('#eyebrow').textContent = P.FACTS[level].label + ' Part ' + PART + ' (Cambridge-style practice)';
    ALL = allQuestions();
    var exact = null;
    if (typeof hv === 'string' && hv !== 'topic') exact = ALL.filter(function (q) { return q.id.toLowerCase() === hv.toLowerCase(); })[0] || null;
    if (exact) topic = exact.task ? 'task-' + exact.task : (exact.themeId.indexOf('bank-') === 0 ? exact.themeId : 'all');
    fillTopics(); timerNote(); setPool(false); resetTimer();
    if (exact) {
      bag = bag.filter(function (q) { return q.id !== exact.id; });
      show(exact, true);
    } else show(drawNew(), true);
  }

  window.addEventListener('hashchange', function () {
    var h = decodeURIComponent((location.hash || '').slice(1));
    if (!h || (pos >= 0 && hist[pos] && hist[pos].id === h)) return;
    if (PART === 4 && h.indexOf('task-') === 0 && links.links[h.slice(5)]) {
      var tl = h.slice(5); level = tl.indexOf('c1-') === 0 ? 'c1' : 'b2';
      $$('button[data-level]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-level') === level)); });
      body.setAttribute('data-level', level); $('#eyebrow').textContent = P.FACTS[level].label + ' Part ' + PART + ' (Cambridge-style practice)';
      ALL = allQuestions(); topic = h; fillTopics(); timerNote(); setPool(false); resetTimer(); show(drawNew(), true); return;
    }
    var q = ALL.filter(function (x) { return x.id.toLowerCase() === h.toLowerCase(); })[0];
    if (q) show(q, true);
  });

  Promise.all([P.fetchJSON('/cambridge/practice/data/questions.json'), P.fetchJSON('/cambridge/practice/data/part4-links.json'),
    P.fetchJSON('/cambridge/part3/part3-tasks.json'), P.fetchOptional('/cambridge/practice/data/bank-extra.json')])
    .then(function (r) { data = r[0]; links = r[1]; p3 = r[2]; bank = r[3]; init(); })
    .catch(function (err) { $('#q-text').textContent = 'Could not load the questions: ' + (err.message || err) + ' (open this page through a web server).'; });
})();
