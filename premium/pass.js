/* WaffleBrain Premium: shared access helper for the Premium pages (hub, Part 3 practice, mock test).
   Holds NO paid content. It asks the server for each item and the server decides.
   Owner pass: localStorage "wb_premium_pass" (this browser). Class pass: from the link's #c=... fragment, kept in this tab only (sessionStorage).
   The old "waffle_pro_unlocked" flag is never read here: it proves nothing. */
(function () {
  'use strict';
  var F = '/.netlify/functions/', PASS_KEY = 'wb_premium_pass', CLASS_KEY = 'wb_premium_class';
  var W = window.WBPass = {};
  function load(key, store) { try { var v = JSON.parse(store.getItem(key) || 'null'); return v && v.token ? v : null; } catch (e) { return null; } }
  function save(key, store, v) { try { store.setItem(key, JSON.stringify(v)); } catch (e) { /* storage blocked: the pass lasts for this page only */ } }
  function drop(key, store) { try { store.removeItem(key); } catch (e) { /* ignore */ } }
  W.owner = load(PASS_KEY, localStorage);
  W.cls = load(CLASS_KEY, sessionStorage);
  W.notice = '';          // set when a pass was refused or has expired: pages show it

  // A student link looks like ...#c=<token>. Keep it in this tab only and take it out of the address bar and history.
  W.takeClassLink = function () {
    var m = /(?:^#|&)c=([A-Za-z0-9._-]+)/.exec(location.hash || ''); if (!m) return null;
    var t = m[1], scope = null;
    try { var p = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); scope = p.scope; W.cls = { token: t, scope: p.scope, expiresAt: p.exp }; save(CLASS_KEY, sessionStorage, W.cls); }
    catch (e) { W.notice = 'That student link is not valid.'; }
    try { history.replaceState(null, '', location.pathname + location.search + (scope ? '#' + scope : '')); } catch (e) { /* ignore */ }
    return scope;
  };
  W.token = function () { return W.owner ? W.owner.token : W.cls ? W.cls.token : ''; };
  W.isOwner = function () { return !!W.owner; };
  W.isClass = function () { return !W.owner && !!W.cls; };
  W.api = function (name, opts) {
    opts = opts || {}; opts.cache = 'no-store'; opts.credentials = 'omit';
    return fetch(F + name, opts).then(function (r) { return r.json().catch(function () { return {}; }).then(function (b) { return { status: r.status, body: b }; }); });
  };
  W.headers = function (tok) { var h = { 'Content-Type': 'application/json' }; if (tok) h.Authorization = 'Bearer ' + tok; return h; };
  // Quietly renew an owner pass that is close to expiry (this also re-checks the purchase). A Stripe outage keeps the current pass.
  W.refresh = function () {
    if (!W.owner || W.owner.expiresAt - Date.now() / 1000 > 2 * 86400) return Promise.resolve();
    return W.api('premium-refresh', { method: 'POST', headers: W.headers(W.owner.token), body: '{}' }).then(function (r) {
      if (r.status === 200) { W.owner = r.body; save(PASS_KEY, localStorage, W.owner); }
      else if (r.status === 403) { W.owner = null; drop(PASS_KEY, localStorage); W.notice = 'This browser no longer has Premium access.'; }
      else if (r.status === 401) { W.owner = null; drop(PASS_KEY, localStorage); W.notice = 'Your access has expired. Unlock it again on the Premium page.'; }
    });
  };
  W.list = function () { return W.api('premium-content?list=1').then(function (r) { return r.status === 200 ? r.body.items : []; }); };
  W.item = function (id) { return W.api('premium-content?item=' + encodeURIComponent(id), { headers: W.token() ? { Authorization: 'Bearer ' + W.token() } : {} }); };
  W.image = function (id, k, size, of) { return W.api('premium-content?item=' + encodeURIComponent(id) + '&img=' + encodeURIComponent(k) + '&size=' + (size === 'lg' ? 'lg' : 'std') + (of ? '&of=' + encodeURIComponent(of) : ''), { headers: W.token() ? { Authorization: 'Bearer ' + W.token() } : {} }); };      // protected photograph as {src:'data:image/webp;base64,...'}
  W.share = function (id) { return W.api('premium-share', { method: 'POST', headers: W.headers(W.owner.token), body: JSON.stringify({ item: id }) }); };
  W.why = function (r, isFree) {       // a plain-words reason for a refused item
    var e = r.body && r.body.error;
    if (r.status === 401 && e === 'expired') return W.cls && !W.owner ? 'This student link has expired. Ask your teacher for a new one.' : 'Your access has expired. Unlock it again on the Premium page.';
    if (r.status === 401 && e === 'revoked') return 'This link has been switched off by your teacher.';
    if (r.status === 401 || r.status === 403) return W.cls && !W.owner ? 'This link does not open that item.' : 'This item is part of Premium. Unlock it on the Premium page, or try one of the free samples.';
    if (r.status === 404) return 'That item was not found.';
    return 'Something went wrong. Please try again.';
  };
})();
