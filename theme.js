// ─────────────────────────────────────────────
//  WaffleBrain — theme.js
//  Loaded in <head> BEFORE the stylesheet paints, so the saved theme (dark by
//  default, or light) and the compact view are applied with no flash.
//  The visible switches and everything else live in shell.js.
//  Storage: localStorage "wb_theme" = "dark" | "light";
//           sessionStorage "wb_view" = "compact" (this tab only).
// ─────────────────────────────────────────────
(function () {
  var root = document.documentElement;
  var theme = 'dark';
  try {
    var saved = localStorage.getItem('wb_theme');
    if (saved === 'light' || saved === 'dark') theme = saved;
  } catch (e) { /* storage unavailable: stay dark */ }
  root.setAttribute('data-theme', theme);
  try { if (localStorage.getItem('wb_intro_dismissed') === '1') root.setAttribute('data-intro-dismissed', ''); } catch (e) { /* show the introduction */ }
  try {
    if (/[?&]view=compact(&|$)/.test(location.search)) sessionStorage.setItem('wb_view', 'compact');
    if (sessionStorage.getItem('wb_view') === 'compact') root.setAttribute('data-view', 'compact');
  } catch (e) { /* no compact memory */ }
})();
