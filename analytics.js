// Visit statistics: Cloudflare Web Analytics (cookieless page-view counter).
// Loaded only on the real site, so deploy previews, localhost and automated
// browsers (Playwright, Selenium and similar set navigator.webdriver) are
// not counted. It lives in a file, not inline, so the pages' Content-
// Security-Policy can forbid inline scripts. The old Google Analytics code
// has been removed; its historical data stays in the owner's Google account.
(function () {
  var host = location.hostname;
  if (host !== 'wafflebrain.com' && host !== 'www.wafflebrain.com') return;
  if (navigator.webdriver) return;
  var s = document.createElement('script');
  s.type = 'module';
  s.defer = true;
  s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.setAttribute('data-cf-beacon', '{"token": "bb13ec2feef94da591db106ad05b08a3"}');
  document.head.appendChild(s);
})();
