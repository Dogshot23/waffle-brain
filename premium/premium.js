/* WaffleBrain: Premium Cambridge viewer (LOCAL RELEASE CANDIDATE).
   Holds NO paid content. It asks the server for each item and shows it only if the server agrees.
   Passes: owner pass in localStorage "wb_premium_pass" (this browser); class pass from the link's #c=... fragment, kept in this tab only.
   The old "waffle_pro_unlocked" flag is read only to show a hint. It never unlocks anything here. Text is inserted with textContent only. */
(function () {
  'use strict';
  var F = '/.netlify/functions/', $ = function (id) { return document.getElementById(id); };
  var PASS_KEY = 'wb_premium_pass', CLASS_KEY = 'wb_premium_class';
  var status = $('pm-status'), listBox = $('pm-list');
  function say(t) { status.textContent = t || ''; }
  function el(tag, text, cls) { var e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; }
  function ul(arr) { var u = el('ul'); (arr || []).forEach(function (x) { u.appendChild(el('li', x)); }); return u; }
  function load(key, store) { try { var v = JSON.parse(store.getItem(key) || 'null'); return v && v.token ? v : null; } catch (e) { return null; } }
  function save(key, store, v) { try { store.setItem(key, JSON.stringify(v)); } catch (e) { /* storage blocked: the pass lasts for this page only */ } }
  var owner = load(PASS_KEY, localStorage), cls = load(CLASS_KEY, sessionStorage), items = [];
  function api(name, opts) { opts = opts || {}; opts.cache = 'no-store'; opts.credentials = 'omit'; return fetch(F + name, opts).then(function (r) { return r.json().catch(function () { return {}; }).then(function (b) { return { status: r.status, body: b }; }); }); }
  function headers(tok) { var h = { 'Content-Type': 'application/json' }; if (tok) h.Authorization = 'Bearer ' + tok; return h; }

  function refreshIfNeeded() {            // quietly renew an owner pass that is close to expiry (this also re-checks the purchase)
    if (!owner) return Promise.resolve();
    if (owner.expiresAt - Date.now() / 1000 > 2 * 86400) return Promise.resolve();
    return api('premium-refresh', { method: 'POST', headers: headers(owner.token), body: '{}' }).then(function (r) {
      if (r.status === 200) { owner = r.body; save(PASS_KEY, localStorage, owner); }
      else if (r.status === 403) { owner = null; try { localStorage.removeItem(PASS_KEY); } catch (e) { } say('This browser no longer has Premium access for the new packs.'); }
      else if (r.status === 401) { owner = null; try { localStorage.removeItem(PASS_KEY); } catch (e) { } say('Your access has expired. Use the form to unlock it again.'); }
      else if (r.status === 503) { say('We could not re-check your access just now. Your current access still works. It will be re-checked next time.'); }   // outage: keep the pass
    });
  }
  function token() { return owner ? owner.token : cls ? cls.token : ''; }

  function pageFor(i) { return i.kind === 'mock' ? '/premium/mock/?pack=' + encodeURIComponent(i.id) : '/premium/part3/#' + encodeURIComponent(i.id); }
  function drawList() {
    var box = listBox; box.textContent = ''; box.className = '';
    var sc = cls && !owner ? cls.scope : null;
    [['b2', 'B2 First'], ['c1', 'C1 Advanced']].forEach(function (lv) {
      [['task', 'Part 3 collaborative tasks'], ['mock', 'Full mock speaking tests']].forEach(function (kd) {
        var rows = items.filter(function (i) { return i.level === lv[0] && i.kind === kd[0] && (!sc || i.id === sc); }); if (!rows.length) return;
        box.appendChild(el('h3', lv[1] + ': ' + kd[1]));
        var g = el('ul', null, 'pm-grid');
        rows.forEach(function (i) {
          var li = el('li'), a = el('a', null, 'pm-card'); a.href = pageFor(i);
          a.appendChild(el('span', i.free ? 'Free sample' : (owner || (cls && cls.scope === i.id) ? 'Premium: open' : 'Premium'), 'pm-tag' + (i.free || owner ? '' : ' lock')));
          a.appendChild(el('strong', i.title.replace(/^Premium mock \d+: /, '')));
          a.appendChild(el('span', i.kind === 'mock' ? 'Parts 1 to 4 with timers' : 'Timer, five-idea diagram, teacher and student views', 'pm-meta'));
          li.appendChild(a); g.appendChild(li);
        });
        box.appendChild(g);
      });
    });
  }
  // The emailed link only OPENS this page. Using it up needs a click, so an email scanner that merely loads the page (even one that runs scripts) cannot waste it.
  function askToUnlock() {
    return new Promise(function (resolve) {
      var box = $('pm-status'); box.textContent = ''; var b = document.createElement('button'); b.type = 'button'; b.className = 'pm-btn'; b.textContent = 'Unlock Premium on this browser';
      var p = document.createElement('p'); p.textContent = 'Your link is ready. Press the button to use it (it works once).'; box.appendChild(p); box.appendChild(b);
      b.addEventListener('click', function () { box.textContent = 'Checking...'; resolve(); });
    });
  }
  function start() {
    var m = /^#([rc])=([A-Za-z0-9._-]+)$/.exec(location.hash || '');
    var pending = Promise.resolve();
    if (m) { history.replaceState(null, '', location.pathname);       // never leave a pass in the address bar or history
      if (m[1] === 'r') pending = askToUnlock().then(function () { return api('premium-claim', { method: 'POST', headers: headers(), body: JSON.stringify({ restore: m[2] }) }); }).then(function (r) {
        if (r.status === 200) { owner = r.body; save(PASS_KEY, localStorage, owner); say('Done. This browser can now open the Premium packs.'); }
        else if (r.status === 503) say('We cannot check your purchase right now. Please open the link again in a few minutes. It has not been used up.');
        else say(r.body && r.body.error === 'used' ? 'That link has already been used. Ask for a new one below.' : r.body && r.body.error === 'expired' ? 'That link has expired. Ask for a new one below.' : r.body && r.body.error === 'no_purchase' ? 'We could not confirm a purchase. Please check the email address.' : 'That link is not valid. Ask for a new one below.');
      });
      else { var t = m[2]; try { var p = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); location.replace((/mock/.test(p.scope) ? '/premium/mock/' : '/premium/part3/') + '?view=student#c=' + t); return; } catch (e) { say('That student link is not valid.'); } }
    }
    var sm = /^\?session_id=(cs_(?:test|live)_[A-Za-z0-9]+)$/.exec(location.search || '');       // automatic unlock right after buying (only works once the checkout return address points here)
    if (sm && !m) { history.replaceState(null, '', location.pathname); pending = api('premium-claim', { method: 'POST', headers: headers(), body: JSON.stringify({ session_id: sm[1] }) }).then(function (r) { if (r.status === 200) { owner = r.body; save(PASS_KEY, localStorage, owner); say('Thank you. This browser can now open the Premium packs.'); } else say('Use the form below with your purchase email to unlock the new packs.'); }); }
    pending.then(function () { return refreshIfNeeded(); }).then(function () { return api('premium-content?list=1'); }).then(function (r) { items = r.status === 200 ? r.body.items : []; drawList(); if (owner || cls) $('pm-restore').hidden = true; });
    try { if (localStorage.getItem('waffle_pro_unlocked') === 'true' && !owner) $('pm-flag-hint').hidden = false; } catch (e) { }
  }
  $('pm-restore-form').addEventListener('submit', function (e) {
    e.preventDefault(); var msg = $('pm-restore-msg'); msg.textContent = 'Checking...';
    api('premium-restore', { method: 'POST', headers: headers(), body: JSON.stringify({ email: $('pm-email').value }) }).then(function (r) { msg.textContent = r.status === 200 ? r.body.message : r.status === 429 ? r.body.message : r.status === 503 ? r.body.message : 'Please check the email address.'; });
  });
  window.addEventListener('hashchange', function () { if (/^#[rc]=/.test(location.hash)) start(); });
  start();
})();
