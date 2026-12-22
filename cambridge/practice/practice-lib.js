// WaffleBrain Cambridge practice (Parts 1 and 4, mock test, task dealer): shared helpers.
// No network calls except same-origin JSON. No cookies. No analytics.
// Storage (all optional, all wrapped so a blocked browser still works):
//   localStorage  "wb_theme"            theme (shared with the site)
//   sessionStorage "wb_cam_mode"        Exam/Guided choice (same key as the live Cambridge pages)
(function () {
  'use strict';
  var root = document.documentElement;
  var WB = window.WBP = {};

  WB.$ = function (s, c) { return (c || document).querySelector(s); };
  WB.$$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  WB.el = function (tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  WB.fmt = function (s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };
  WB.fetchJSON = function (url) {
    return fetch(url, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('Could not load ' + url + ' (' + r.status + ')');
      return r.json();
    });
  };
  WB.fetchOptional = function (url) { return WB.fetchJSON(url).catch(function () { return null; }); };

  // Storage that never throws
  WB.store = function (kind) {
    var area = null;
    try { area = window[kind]; area.setItem('__t', '1'); area.removeItem('__t'); } catch (e) { area = null; }
    return {
      get: function (k, d) { try { var v = area && area.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
      set: function (k, v) { try { if (area) area.setItem(k, JSON.stringify(v)); } catch (e) { /* not saved */ } },
      ok: !!area
    };
  };

  // Seeded random numbers (mock test links reopen the same test)
  WB.rng = function (seed) {
    var h = 1779033703 ^ String(seed).length;
    for (var i = 0; i < String(seed).length; i++) { h = Math.imul(h ^ String(seed).charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    var a = (h ^ (h >>> 16)) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  WB.shuffle = function (a, rnd) {
    rnd = rnd || Math.random; a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };

  // Theme (same key and attribute as the live site)
  var themeBtn = WB.$('#theme-toggle');
  function applyTheme(t) {
    root.setAttribute('data-theme', t);
    if (themeBtn) themeBtn.setAttribute('aria-pressed', String(t === 'light'));
  }
  applyTheme(root.getAttribute('data-theme') || 'dark');
  if (themeBtn) themeBtn.addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    try { localStorage.setItem('wb_theme', next); } catch (e) { /* not saved */ }
    applyTheme(next);
  });

  // Optional sound (off by default); a short beep made in the browser
  var soundOn = false, ctx = null;
  WB.beep = function (long) {
    if (!soundOn) return;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 880; g.gain.value = 0.08;
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + (long ? 0.6 : 0.2));
    } catch (e) { /* no audio */ }
  };
  WB.bindSound = function (btn) {
    if (!btn) return;
    btn.addEventListener('click', function () {
      soundOn = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(soundOn));
      btn.textContent = soundOn ? 'Sound: on' : 'Sound: off';
      if (soundOn) WB.beep();
    });
  };

  // Countdown timer based on the clock (accurate if the tab is slow)
  WB.makeTimer = function (opts) {
    var T = { total: 0, left: 0, running: false, endAt: 0, id: 0 };
    function tick() {
      T.left = Math.max(0, (T.endAt - Date.now()) / 1000);
      if (opts.onTick) opts.onTick(T.left, T.total);
      if (T.left <= 0) { T.stop(); if (opts.onDone) opts.onDone(); }
    }
    T.set = function (secs) { T.stop(); T.total = secs; T.left = secs; if (opts.onTick) opts.onTick(T.left, T.total); };
    T.start = function () { if (T.left <= 0) T.left = T.total; T.running = true; T.endAt = Date.now() + T.left * 1000; clearInterval(T.id); T.id = setInterval(tick, 200); tick(); };
    T.pause = function () { if (!T.running) return; tick(); T.running = false; clearInterval(T.id); };
    T.resume = function () { if (T.running || T.left <= 0) return; T.start(); };
    T.stop = function () { T.running = false; clearInterval(T.id); };
    return T;
  };

  // Copy text. Falls back to a prompt where the clipboard is not allowed.
  WB.copy = function (text, done) {
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.className = 'visually-hidden';
      document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      if (!ok) window.prompt('Copy this link', text);
      if (done) done(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { if (done) done(true); }, fallback);
    else fallback();
  };

  // Full screen: browser full screen where available, plus a CSS full-window view as a fallback.
  WB.presenter = function (stage, btn, onChange) {
    var body = document.body;
    function set(on) {
      stage.classList.toggle('is-present', on); body.classList.toggle('present-open', on);
      if (btn) btn.textContent = on ? 'Exit full screen' : 'Full screen';
      if (on && stage.requestFullscreen) { try { var r = stage.requestFullscreen(); if (r && r.catch) r.catch(function () { /* CSS view is enough */ }); } catch (e) { /* overlay only */ } }
      if (!on && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
      if (onChange) onChange(on);
    }
    if (btn) btn.addEventListener('click', function () { set(!stage.classList.contains('is-present')); });
    document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && stage.classList.contains('is-present')) set(false); });
    return { toggle: function () { set(!stage.classList.contains('is-present')); }, off: function () { if (stage.classList.contains('is-present')) set(false); }, isOn: function () { return stage.classList.contains('is-present'); } };
  };

  // Single-letter shortcuts only (as on the live Cambridge pages); ignored while typing or with modifier keys.
  WB.keys = function (map, opts) {
    var dis = false;
    document.addEventListener('keydown', function (e) {
      if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
      var t = e.target, tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
      var d = document.querySelector('dialog[open]'); if (d) return;
      if (e.key === 'Escape' && map.Escape) { map.Escape(e); return; }
      if (e.key.length !== 1) return;
      if (dis) return;
      var fn = map[e.key.toLowerCase()];
      if (fn) { e.preventDefault(); fn(e); }
    });
    return { disable: function (v) { dis = !!v; } };
  };

  // Polite announcement for screen readers (uses the page's #status or #announce region)
  WB.say = function (msg) {
    var r = WB.$('#announce') || WB.$('#status');
    if (!r) return;
    r.textContent = '';
    window.setTimeout(function () { r.textContent = msg; }, 30);
  };

  // The five-card ring (Part 3 layout, used in the mock test)
  WB.renderRing = function (container, task) {
    container.textContent = '';
    var q = WB.el('div', 'ring-q');
    q.appendChild(WB.el('p', 'q-intro', task.context));
    q.appendChild(WB.el('p', 'q-one', task.question));
    container.appendChild(q);
    task.options.forEach(function (opt, i) {
      var c = WB.el('div', 'ring-opt ring-o' + (i + 1));
      c.appendChild(WB.el('span', 'ring-n', String(i + 1)));
      c.appendChild(WB.el('span', 'ring-t', opt));
      container.appendChild(c);
    });
  };

  // Level / exam facts (verified against Cambridge handbooks, 22 Dec 2026: see EXAM_FACTS_VERIFIED.md)
  WB.FACTS = {
    b2: { label: 'B2 First', test: '14 minutes', p1: 120, p4: 240, p4label: '4 minutes' },
    c1: { label: 'C1 Advanced', test: '15 minutes', p1: 120, p4: 300, p4label: '5 minutes' }
  };
})();
