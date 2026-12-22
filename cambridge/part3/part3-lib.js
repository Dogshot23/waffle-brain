// WaffleBrain Cambridge practice LAB: shared helpers (prototype, local only).
// No network calls except same-origin JSON. No analytics, no cookies.
// Storage: theme (localStorage "wb_theme", shared with the site) only.
(function () {
  'use strict';
  var root = document.documentElement;
  var WB = window.WBLab = {};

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
  WB.shuffle = function (a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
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

  // Optional sound (off by default). A short beep made in the browser, no audio files.
  var soundOn = false, ctx = null;
  WB.setSound = function (on) { soundOn = !!on; };
  WB.isSound = function () { return soundOn; };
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
      var on = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(on));
      btn.textContent = on ? 'Sound: on' : 'Sound: off';
      WB.setSound(on); if (on) WB.beep();
    });
  };

  // Countdown timer based on the clock, so it stays accurate if the tab is slow.
  WB.makeTimer = function (opts) {
    var T = { total: 0, left: 0, running: false, endAt: 0, id: 0 };
    function tick() {
      T.left = Math.max(0, (T.endAt - Date.now()) / 1000);
      if (opts.onTick) opts.onTick(T.left, T.total);
      if (T.left <= 0) { T.stop(); if (opts.onDone) opts.onDone(); }
    }
    T.set = function (secs) { T.stop(); T.total = secs; T.left = secs; if (opts.onTick) opts.onTick(T.left, T.total); };
    T.start = function (secs) { if (secs != null) { T.total = secs; T.left = secs; } T.running = true; T.endAt = Date.now() + T.left * 1000; clearInterval(T.id); T.id = setInterval(tick, 200); tick(); };
    T.pause = function () { if (!T.running) return; tick(); T.running = false; clearInterval(T.id); };
    T.resume = function () { if (T.running || T.left <= 0) return; T.start(); };
    T.stop = function () { T.running = false; clearInterval(T.id); };
    return T;
  };

  // The five-card ring (used by Part 3 and by the mock exam)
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
})();
