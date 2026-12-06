// ─────────────────────────────────────────────
//  WaffleBrain — shell.js
//  Page chrome shared by the Teacher and Student pages. It does NOT touch
//  Waffle data, filters, history or premium access (app.js / student.js do).
//    • theme switch (dark default / light), remembered in localStorage
//    • compact view switch + "Pop out beside your lesson" window
//    • the dismissible introduction (Teacher page)
//    • ticket header (collection name + № number)
//    • keeps the Collection list keyboard-reachable in the desktop sidebar
//    • fit(): shrinks a long prompt a little, never below a readable floor;
//      after that the page simply scrolls (nothing is ever overlaid)
//  Pages may define window.WBShellState() → { collection, level, category,
//  waffle } so the pop-out window opens on the very same Waffle.
// ─────────────────────────────────────────────
(function () {
  'use strict';
  var root = document.documentElement;
  var $ = function (id) { return document.getElementById(id); };
  var isStudent = document.body.classList.contains('student');
  var desktopQuery = window.matchMedia('(min-width: 1000px)');

  // ── Theme ────────────────────────────────────
  var themeBtn = $('theme-toggle');
  var THEME_COLOR = { dark: '#0E2347', light: '#F6EDD6' };
  function applyTheme(t) {
    root.setAttribute('data-theme', t);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLOR[t]);
    if (themeBtn) {
      themeBtn.setAttribute('aria-pressed', String(t === 'light'));
      themeBtn.setAttribute('aria-label', t === 'light' ? 'Light theme. Switch to dark theme' : 'Dark theme. Switch to light theme');
      themeBtn.title = t === 'light' ? 'Switch to dark theme' : 'Switch to light theme';
    }
    scheduleFit();
  }
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      try { localStorage.setItem('wb_theme', next); } catch (e) { /* not saved */ }
      applyTheme(next);
    });
  }
  window.addEventListener('storage', function (e) {          // a pop-out window follows the main window
    if (e.key === 'wb_theme' && (e.newValue === 'light' || e.newValue === 'dark')) applyTheme(e.newValue);
  });
  applyTheme(root.getAttribute('data-theme') || 'dark');

  // ── Compact view ─────────────────────────────
  var viewBtn = $('view-toggle');
  function isCompact() { return root.getAttribute('data-view') === 'compact'; }
  function syncViewBtn() {
    if (!viewBtn) return;
    viewBtn.textContent = isCompact() ? 'Full view' : 'Compact view';
    viewBtn.setAttribute('aria-pressed', String(isCompact()));
  }
  if (viewBtn) {
    viewBtn.addEventListener('click', function () {
      var on = !isCompact();
      if (on) root.setAttribute('data-view', 'compact'); else root.removeAttribute('data-view');
      try { if (on) sessionStorage.setItem('wb_view', 'compact'); else sessionStorage.removeItem('wb_view'); } catch (e) { /* this view only */ }
      syncViewBtn();
      fixTabStops();
      scheduleFit();
    });
  }
  syncViewBtn();
  // theme.js read ?view=compact; tidy it out of the address bar, keep other parameters.
  if (/[?&]view=compact/.test(location.search)) {
    try {
      var u = new URL(location.href);
      u.searchParams.delete('view');
      history.replaceState(null, '', u.pathname + (u.search || '') + u.hash);
    } catch (e) { /* leave it */ }
  }

  // ── Pop out ──────────────────────────────────
  var popBtn = $('popout-btn');
  if (popBtn) {
    popBtn.addEventListener('click', function () {
      var s = (typeof window.WBShellState === 'function') ? window.WBShellState() : null;
      var params = new URLSearchParams();
      if (s && s.collection) {
        params.set('collection', s.collection);
        if (s.level) params.set('level', s.level);
        if (s.category) params.set('category', s.category);
        if (s.waffle !== undefined && s.waffle !== null && s.waffle !== '') params.set('waffle', s.waffle);
      }
      params.set('view', 'compact');
      var page = isStudent ? 'student.html' : 'index.html';
      window.open(page + '?' + params.toString(), 'wafflebrain-popout',
        'popup=yes,width=430,height=780,menubar=no,toolbar=no,location=no,status=no');
    });
  }

  // ── Introduction (Teacher page) ──────────────
  var intro = $('intro'), introClose = $('intro-close');
  if (intro) {
    var dismissed = false;
    try { dismissed = localStorage.getItem('wb_intro_dismissed') === '1'; } catch (e) { /* show it */ }
    intro.hidden = dismissed;
    introClose.addEventListener('click', function () {
      intro.hidden = true;
      try { localStorage.setItem('wb_intro_dismissed', '1'); } catch (e) { /* not saved */ }
      scheduleFit();
    });
  }

  // ── Ticket header: collection name + № ───────
  var card = $('prompt-card');
  function pad(n) { return String(n).padStart(4, '0'); }
  function updateTicket() {
    var coll = $('ticket-coll'), no = $('ticket-no');
    if (coll && window.COLLECTIONS) {
      var id = document.body.dataset.collection || 'general';
      var c = window.COLLECTIONS.filter(function (x) { return x.id === id; })[0];
      var label = c ? (c.icon || '') + ' ' + c.name : '';
      if (coll.textContent !== label) coll.textContent = label;   // only when changed: this node is inside the observed card
    }
    if (no) {
      var wid = card && card.dataset.waffleId;
      var text = wid && /^\d+$/.test(wid) ? '№ ' + pad(wid) : '';
      if (no.textContent !== text) no.textContent = text;
    }
  }

  // ── Collection list: keep ONE tab stop in the sidebar ──
  var list = $('waffle-list');
  function fixTabStops() {
    if (!list) return;
    var opts = list.querySelectorAll('.waffle-option');
    var sidebar = desktopQuery.matches && !isCompact();
    for (var i = 0; i < opts.length; i++) {
      opts[i].tabIndex = (sidebar && opts[i].getAttribute('aria-selected') === 'true') ? 0 : -1;
    }
  }
  // Used by app.js / student.js after a keyboard choice, where focus used to return to the (now hidden) menu button.
  window.WBFocusCollectionControl = function () {
    var trigger = $('waffle-trigger');
    if (trigger && trigger.offsetParent !== null) { trigger.focus(); return; }
    var sel = list && list.querySelector('.waffle-option[aria-selected="true"]');
    if (sel) sel.focus();
  };

  // ── fit(): long prompts ──────────────────────
  // Shrinks the prompt a little (down to a floor that stays comfortable to
  // read, higher for Student prompts), then the secondary text slightly. If it
  // still does not fit the window, the PAGE scrolls: no sticky bar covers text.
  var promptEl = $('prompt-text') || $('waffle-text');
  var fitQueued = false;
  function scheduleFit() {
    if (fitQueued) return;
    fitQueued = true;
    requestAnimationFrame(function () { fitQueued = false; fit(); });
  }
  function fit() {
    if (!promptEl) return;
    promptEl.style.removeProperty('--pf');
    root.style.removeProperty('--sf');
    var desktop = desktopQuery.matches && !isCompact();
    var floor = isStudent ? (desktop ? 21 : 19) : (desktop ? 22 : 19);
    var tall = function () { return root.scrollHeight > window.innerHeight + 1; };
    var size = parseFloat(getComputedStyle(promptEl).fontSize);
    while (tall() && size > floor) { size -= 1; promptEl.style.setProperty('--pf', size + 'px'); }
    var sf = 1;
    while (tall() && sf > 0.92) { sf = Math.round((sf - 0.04) * 100) / 100; root.style.setProperty('--sf', String(sf)); }
  }
  window.WBShell = { fit: scheduleFit };

  var mo = new MutationObserver(function () { updateTicket(); fixTabStops(); scheduleFit(); });
  if (card) mo.observe(card, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-waffle-id', 'class'] });
  if (list) mo.observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
  mo.observe(document.body, { attributes: true, attributeFilter: ['data-collection'] });
  window.addEventListener('resize', function () { fixTabStops(); scheduleFit(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleFit);
  updateTicket(); fixTabStops(); scheduleFit();
})();
