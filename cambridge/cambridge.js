// ─────────────────────────────────────────────
//  WaffleBrain: Cambridge Speaking Part 2 practice pages (cambridge.js)
//  Progressive enhancement: the pages are complete without this file.
//  Adds: Guided / Exam mode, optional 1:00 and 0:30 timers, partner question
//  reveal, full-screen presentation, photo enlarge, copy student link, theme.
//  Stores the theme (localStorage "wb_theme", shared with the app) and, for this
//  browser tab only, the chosen practice mode (sessionStorage "wb_cam_mode").
//  No analytics, no cookies, no other storage. Keyboard: single letters
//  T R G P F only; Space and the arrow keys (used by the main app) are untouched.
// ─────────────────────────────────────────────
(function () {
  'use strict';
  var root = document.documentElement;
  var body = document.body;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  // ── Theme (same key and attribute as the app) ───────────────
  var themeBtn = $('#theme-toggle');
  var THEME_COLOR = { dark: '#0E2347', light: '#F6EDD6' };
  function applyTheme(t) {
    root.setAttribute('data-theme', t);
    var meta = $('meta[name="theme-color"]'); if (meta) meta.setAttribute('content', THEME_COLOR[t]);
    if (themeBtn) themeBtn.setAttribute('aria-pressed', String(t === 'light'));
  }
  applyTheme(root.getAttribute('data-theme') || 'dark');
  if (themeBtn) themeBtn.addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    try { localStorage.setItem('wb_theme', next); } catch (e) { /* not saved */ }
    applyTheme(next);
  });

  var tasks = $$('.task');
  if (!tasks.length) return;                       // hub page: nothing else to do

  // ── Mode and view from the URL ──────────────────────────────
  var params = new URLSearchParams(location.search);
  var student = params.get('view') === 'student';
  // Default is Exam practice. Order of precedence: link (?mode=) > mode chosen earlier
  // this session (sessionStorage, cleared when the tab closes) > exam. Student links are always exam.
  var saved = null;
  try { saved = sessionStorage.getItem('wb_cam_mode'); } catch (e) { /* not available */ }
  var pick = params.get('mode');
  var mode = (pick === 'exam' || pick === 'guided') ? pick
    : student ? 'exam'
    : (saved === 'guided' ? 'guided' : 'exam');
  if (student) body.setAttribute('data-view', 'student');
  var modeBtns = $$('[data-mode]');
  function setMode(m) {
    mode = m; body.setAttribute('data-mode', m);
    try { sessionStorage.setItem('wb_cam_mode', m); } catch (e) { /* not saved */ }
    modeBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === m)); });
  }
  modeBtns.forEach(function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); }); });

  // ── Per-task state ──────────────────────────────────────────
  var current = null;                              // task last used (for shortcuts)
  function activeTask() {
    if (current) return current;
    var h = location.hash && document.getElementById(location.hash.slice(1));
    if (h && h.classList.contains('task')) return h;
    var best = tasks[0], bestD = Infinity;
    tasks.forEach(function (t) { var d = Math.abs(t.getBoundingClientRect().top); if (d < bestD) { bestD = d; best = t; } });
    return best;
  }
  function fmt(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }

  tasks.forEach(function (task) {
    var S = { preset: 'long', total: +task.getAttribute('data-long-secs'), left: +task.getAttribute('data-long-secs'), running: false, endAt: 0, id: 0 };
    task._S = S;
    var stage = $('[data-stage]', task), timer = $('[data-timer]', task);
    var timeEl = $('[data-time]', task), bar = $('[data-bar]', task), status = $('[data-status]', task);
    var modeLabel = $('[data-mode-label]', task), startBtn = $('[data-act="start"]', task), hint = $('[data-hint]', task);
    var partnerBtn = $('[data-act="reveal"]', task), partnerQ = $('[data-partner]', task);
    var presentBtn = $('[data-act="present"]', task);

    function draw() {
      timeEl.textContent = fmt(S.left);
      bar.style.setProperty('--p', String(S.total ? S.left / S.total : 0));
      startBtn.textContent = S.running ? 'Pause' : (S.left < S.total && S.left > 0 ? 'Resume' : 'Start');
      hint.hidden = !(S.running && S.preset === 'long' && S.left <= 20 && S.left > 0);
    }
    function stop() { S.running = false; clearInterval(S.id); }
    function tick() {
      S.left = Math.max(0, (S.endAt - Date.now()) / 1000);
      if (S.left <= 0) {
        stop(); S.left = 0; timer.classList.add('timeup');
        status.textContent = 'Time is up.';
      }
      draw();
    }
    S.start = function () {
      current = task;
      if (S.running) { stop(); status.textContent = 'Paused.'; draw(); return; }
      if (S.left <= 0) S.left = S.total;
      timer.classList.remove('timeup'); status.textContent = '';
      S.endAt = Date.now() + S.left * 1000; S.running = true;
      clearInterval(S.id); S.id = setInterval(tick, 200); draw();
    };
    S.reset = function () { stop(); S.left = S.total; timer.classList.remove('timeup'); status.textContent = ''; draw(); };
    S.setPreset = function (p) {
      S.preset = p; S.total = +task.getAttribute('data-' + p + '-secs'); S.reset();
      modeLabel.textContent = task.getAttribute('data-label-' + p) || (p === 'long' ? 'Long turn' : 'Partner');
      $$('[data-preset]', task).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-preset') === p)); });
    };
    S.reveal = function () {
      current = task; partnerQ.hidden = !partnerQ.hidden;
      partnerBtn.setAttribute('aria-expanded', String(!partnerQ.hidden));
    };

    // Presentation (full screen). Uses the browser's full-screen mode where it
    // exists and a full-window overlay where it does not (e.g. iPhone Safari).
    var idleTimer = 0, presenting = false;
    function wake() {
      stage.classList.remove('is-idle'); clearTimeout(idleTimer);
      if (presenting) idleTimer = setTimeout(function () { stage.classList.add('is-idle'); }, 3000);
    }
    function setPresenting(on) {
      presenting = on; current = task;
      stage.classList.toggle('is-present', on); task.classList.toggle('presenting', on); body.classList.toggle('present-open', on);
      presentBtn.textContent = on ? 'Exit full screen' : 'Present full screen';
      stage.classList.remove('is-idle'); clearTimeout(idleTimer);
      if (on) wake();
    }
    S.present = function () {
      if (!presenting) {
        setPresenting(true);
        if (stage.requestFullscreen) { try { var r = stage.requestFullscreen(); if (r && r.catch) r.catch(function () {}); } catch (e) { /* overlay only */ } }
      } else {
        if (document.fullscreenElement === stage && document.exitFullscreen) document.exitFullscreen();
        setPresenting(false);
      }
    };
    S.isPresenting = function () { return presenting; };
    S.exitPresent = function () { if (presenting) S.present(); };
    ['mousemove', 'touchstart', 'keydown', 'click'].forEach(function (ev) { stage.addEventListener(ev, wake, { passive: true }); });
    document.addEventListener('fullscreenchange', function () {
      if (presenting && !document.fullscreenElement && stage.classList.contains('is-present') && !S._overlayOnly) setPresenting(false);
    });

    task.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act],[data-preset]'); if (!b) return;
      current = task;
      var act = b.getAttribute('data-act');
      if (b.hasAttribute('data-preset')) S.setPreset(b.getAttribute('data-preset'));
      else if (act === 'start') S.start();
      else if (act === 'reset') S.reset();
      else if (act === 'reveal') S.reveal();
      else if (act === 'present') S.present();
      else if (act === 'keys') openKeys();
      else if (act === 'copylink') copyLink(task, b);
    });
    draw();
  });

  // ── Copy student link ───────────────────────────────────────
  function copyLink(task, btn) {
    var url = location.origin + location.pathname + '?view=student&mode=exam#' + task.id;
    var done = function () { var old = btn.textContent; btn.textContent = 'Link copied'; setTimeout(function () { btn.textContent = old; }, 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(url).then(done, fallback); } else fallback();
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = url; ta.setAttribute('readonly', ''); ta.className = 'visually-hidden';
      document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { window.prompt('Copy this link', url); } document.body.removeChild(ta);
    }
  }

  // ── Enlarge a photograph ────────────────────────────────────
  var lb = $('#lightbox'), lbImg = $('#lightbox-img');
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.photo-btn');
    if (b && lb) { lbImg.src = b.getAttribute('data-large'); lbImg.alt = b.getAttribute('data-alt') || ''; if (lb.showModal) lb.showModal(); else lb.setAttribute('open', ''); return; }
    if (e.target === lb) lb.close();
  });

  // ── Shortcuts (single letters only; see header comment) ─────
  var keysBox = $('#keysbox'), keysOff = $('#keys-off'), off = false;
  function openKeys() { if (keysBox && keysBox.showModal) keysBox.showModal(); }
  if (keysOff) keysOff.addEventListener('change', function () { off = keysOff.checked; });
  function dialogOpen() { return (lb && lb.open) || (keysBox && keysBox.open); }
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key;
    if (k === 'Escape') { tasks.forEach(function (x) { if (x._S.isPresenting()) x._S.exitPresent(); }); return; }
    if (dialogOpen()) return;
    if (k === '?') { openKeys(); return; }
    if (off || k.length !== 1) return;
    var task = activeTask(), S = task._S;
    switch (k.toLowerCase()) {
      case 't': S.start(); break;
      case 'r': S.reset(); break;
      case 'g': setMode(mode === 'guided' ? 'exam' : 'guided'); break;
      case 'p': S.reveal(); break;
      case 'f': S.present(); break;
      default: return;
    }
    e.preventDefault();
  });

  setMode(mode);
})();

// Hub only: exam selector (B2 First / C1 Advanced). Without JavaScript every card stays visible.
(function () {
  var box = document.getElementById('hub-levels'); if (!box) return;
  box.hidden = false;
  var btns = box.querySelectorAll('.hub-lv'), cards = document.querySelectorAll('.hub-cards .exam-card[data-lv]');
  btns.forEach(function (b) { b.addEventListener('click', function () {
    var lv = b.getAttribute('data-lv');
    btns.forEach(function (x) { var on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    cards.forEach(function (c) { c.hidden = !(lv === 'all' || c.getAttribute('data-lv') === lv); });
  }); });
})();
