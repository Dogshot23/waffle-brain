"""Whole-site layout audit at reduced viewports (SIMULATED zoom: smaller CSS window + matching pixel ratio; not real browser zoom).
Looks for: sideways scrolling, things sticking out of the window, clipped text, low contrast, overlapping controls, dialogs/lightboxes/presentation mode that cannot be
reached or closed. python tests/layout_audit.py [--quick] [--json out.json]"""
import os, sys, json, collections
from playwright.sync_api import sync_playwright
BASE = os.environ.get('WB_BASE', 'http://127.0.0.1:9434').rstrip('/')
QUICK = '--quick' in sys.argv
VIEWS = [('1366x768 @100%', 1366, 768, 1), ('1366x768 @125%', 1093, 614, 1.25), ('1366x768 @150%', 911, 512, 1.5), ('1366x768 @200%', 683, 384, 2), ('1366x768 @250%', 546, 307, 2.5), ('1366x768 @300%', 455, 256, 3),
         ('1920x1080 @100%', 1920, 1080, 1), ('1280x400 short', 1280, 400, 1), ('phone 390x844', 390, 844, 2), ('small phone 320x568', 320, 568, 2)]
if QUICK: VIEWS = [VIEWS[0], VIEWS[2], VIEWS[3], VIEWS[5], VIEWS[8]]
PAGES = ['/index.html', '/student.html', '/cambridge/', '/cambridge/b2-first-speaking-part-2/', '/cambridge/c1-advanced-speaking-part-2/', '/cambridge/b2-first-speaking-part-3/', '/cambridge/c1-advanced-speaking-part-3/',
         '/cambridge/practice/interview/', '/cambridge/practice/discussion/', '/cambridge/practice/mock/', '/cambridge/b2-first-speaking-questions/', '/cambridge/c1-advanced-speaking-questions/',
         '/cambridge/guides/', '/cambridge/guides/b2-first-speaking-part-3-guide/', '/speaking-prompts/', '/privacy.html']
AUDIT_JS = r"""() => {
  const out = [], de = document.documentElement;
  const sel = (e) => { let s = e.tagName.toLowerCase(); if (e.id) return s + '#' + e.id; const c = (e.getAttribute('class') || '').trim().split(/\s+/)[0]; return c ? s + '.' + c : s; };
  if (de.scrollWidth > de.clientWidth + 1) out.push(['sideways-scroll', 'page', de.scrollWidth + ' > ' + de.clientWidth]);
  const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05 && !e.closest('[hidden],[aria-hidden="true"],.visually-hidden,dialog:not([open])'); };
  const inScroller = (e) => { for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const o = getComputedStyle(a); if (/(auto|scroll|hidden|clip)/.test(o.overflowX) && a.scrollWidth > a.clientWidth) return true; } return false; };
  const all = [...document.querySelectorAll('body *')].filter(vis);
  const lum = (c) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const parse = (s) => { let m = s.match(/rgba?\(([^)]+)\)/); if (m) { const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
    m = s.match(/color\(srgb ([^)]+)\)/); if (m) { const p = m[1].split(/[ \/]+/).filter(Boolean).map(Number); return [p[0] * 255, p[1] * 255, p[2] * 255, p.length > 3 ? p[3] : 1]; } return null; };
  const bgOf = (e) => { let a = e; while (a) { const cs = getComputedStyle(a); if (cs.backgroundImage !== 'none' && /gradient|url/.test(cs.backgroundImage) && a !== document.body && a !== de) return null; const c = parse(cs.backgroundColor); if (c && c[3] > .95) return c; a = a.parentElement; } return [255, 255, 255, 1]; };
  const seen = new Set(), seenC = new Set();
  for (const e of all) {
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    if ((r.right > innerWidth + 2 || r.left < -2) && cs.position !== 'fixed' && !inScroller(e) && !e.closest('.visually-hidden,svg') && r.width < innerWidth * 3) { const k = sel(e); if (!seen.has(k)) { seen.add(k); out.push(['sticks-out', k, Math.round(r.left) + '..' + Math.round(r.right) + ' of ' + innerWidth]); } }
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
    if (!own) continue;
    if (/(hidden|clip)/.test(cs.overflowX) && e.scrollWidth > e.clientWidth + 2 && cs.textOverflow === 'clip' && cs.whiteSpace !== 'normal') { const k = sel(e); if (!seen.has('c' + k)) { seen.add('c' + k); out.push(['text-clipped', k, e.scrollWidth + ' > ' + e.clientWidth]); } }
    const fg = parse(cs.color), bg = bgOf(e); if (fg && bg) { const a = fg[3]; const f = [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a)]; const L1 = lum(f), L2 = lum(bg), ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
      const big = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && +cs.fontWeight >= 700); const need = big ? 3 : 4.5; if (ratio < need - 0.01) { const k = sel(e) + (e.textContent.trim().slice(0, 18)); if (!seenC.has(k) && seenC.size < 12) { seenC.add(k); out.push(['low-contrast', sel(e), ratio.toFixed(2) + ' (need ' + need + ') "' + e.textContent.trim().slice(0, 24) + '"']); } } }
  }
  const ctl = all.filter((e) => e.matches('button,a[href],select,input,summary')).filter((e) => { const r = e.getBoundingClientRect(); return r.width > 8 && r.height > 8 && getComputedStyle(e).display !== 'inline'; });
  for (let i = 0; i < ctl.length; i++) for (let j = i + 1; j < ctl.length; j++) { const a = ctl[i], b = ctl[j]; if (a.contains(b) || b.contains(a)) continue; const A = a.getBoundingClientRect(), B = b.getBoundingClientRect();
    const w = Math.min(A.right, B.right) - Math.max(A.left, B.left), h = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top); if (w > 4 && h > 4 && (w * h) / Math.min(A.width * A.height, B.width * B.height) > .3) { const k = sel(a) + '/' + sel(b); if (!seen.has('o' + k)) { seen.add('o' + k); out.push(['overlap', k, Math.round(w) + 'x' + Math.round(h) + 'px']); } } }
  return out.slice(0, 40);
}"""
STATE_JS = {
 'paywall': """async () => { const o = [...document.querySelectorAll('.waffle-option')].find(x => x.querySelector('.waffle-option-premium')); if (!o) return [['no-pro-option','', '']]; if (!o.getClientRects().length) { const t = document.querySelector('.waffle-trigger'); if (t) t.click(); await new Promise(r => setTimeout(r, 150)); } o.scrollIntoView({block:'nearest'}); o.click(); await new Promise(r => setTimeout(r, 300)); const d = document.getElementById('paywall'); if (!d || !d.open) return [['dialog-not-open','','']];
   const out = [], r = d.getBoundingClientRect(), sc = /(auto|scroll)/.test(getComputedStyle(d).overflowY) || d.scrollHeight > d.clientHeight; if ((r.bottom > innerHeight + 1 || r.top < -1) && d.scrollHeight <= d.clientHeight + 1) out.push(['dialog-cut-off', 'dialog#paywall', Math.round(r.top) + '..' + Math.round(r.bottom) + ' of ' + innerHeight]); if (r.right > innerWidth + 1 || r.left < -1) out.push(['dialog-sideways', 'dialog#paywall', Math.round(r.left) + '..' + Math.round(r.right)]);
   for (const b of d.querySelectorAll('button')) { b.scrollIntoView({ block: 'nearest' }); const q = b.getBoundingClientRect(); if (q.bottom > innerHeight + 1 || q.top < -1) out.push(['button-unreachable', 'dialog button "' + b.textContent.trim().slice(0, 20) + '"', Math.round(q.top) + '..' + Math.round(q.bottom)]); } return out; }""",
 'lightbox': """async () => { const b = document.querySelector('.photo-btn'); if (!b) return [['no-photo','','']]; b.click(); await new Promise(r => setTimeout(r, 400)); const lb = document.getElementById('lightbox'); if (!lb || !(lb.open || !lb.hidden)) return [['lightbox-not-open','','']]; const out = [], im = document.getElementById('lightbox-img'); const r = im.getBoundingClientRect();
   if (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1) out.push(['photo-cut-off', 'lightbox img', [r.left, r.top, r.right, r.bottom].map(Math.round).join(',') + ' in ' + innerWidth + 'x' + innerHeight]);
   const x = lb.querySelector('button'); if (x) { const q = x.getBoundingClientRect(); if (q.right > innerWidth + 1 || q.bottom > innerHeight + 1 || q.top < -1 || q.left < -1) out.push(['close-unreachable', 'lightbox close', Math.round(q.left) + ',' + Math.round(q.top)]); } return out; }""",
 'present': """async () => { const b = document.getElementById('present-btn'); if (!b) return [['no-present-button','','']]; b.click(); await new Promise(r => setTimeout(r, 400)); const out = [], de = document.documentElement; if (de.scrollWidth > de.clientWidth + 1) out.push(['sideways-scroll', 'presentation mode', de.scrollWidth + ' > ' + de.clientWidth]);
   for (const sel of ['#timer', '#start-btn', '#present-btn', '#exit-present', '[data-exit-present]']) { const e = document.querySelector(sel); if (!e || !e.getClientRects().length) continue; e.scrollIntoView({ block: 'nearest' }); const q = e.getBoundingClientRect(); if (q.bottom > innerHeight + 1 || q.top < -1 || q.right > innerWidth + 1) out.push(['control-off-screen', sel, Math.round(q.left) + ',' + Math.round(q.top) + ',' + Math.round(q.right) + ',' + Math.round(q.bottom)]); } return out; }""",
}
STATES = [('/index.html', 'paywall'), ('/cambridge/b2-first-speaking-part-2/', 'lightbox'), ('/cambridge/c1-advanced-speaking-part-2/', 'lightbox'), ('/cambridge/b2-first-speaking-part-3/', 'present'), ('/cambridge/practice/mock/', 'present')]
issues = collections.OrderedDict(); n = 0
with sync_playwright() as p:
    b = p.chromium.launch()
    for vl, w, h, z in VIEWS:
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=z)
        for theme in ('dark', 'light'):
            ctx.clear_cookies(); 
            for path in PAGES:
                pg = ctx.new_page(); pg.add_init_script(f"try{{localStorage.setItem('wb_theme','{theme}')}}catch(e){{}}")
                try: pg.goto(BASE + path, wait_until='load'); pg.wait_for_timeout(350)
                except Exception as e: issues.setdefault((path, 'load-failed', str(e)[:60]), []).append(vl); pg.close(); continue
                n += 1
                for kind, s, d in pg.evaluate(AUDIT_JS): issues.setdefault((path, kind, s), []).append(f'{vl}/{theme}: {d}')
                for sp, st in STATES:
                    if sp != path: continue
                    pg2 = ctx.new_page(); pg2.add_init_script(f"try{{localStorage.setItem('wb_theme','{theme}')}}catch(e){{}}"); pg2.goto(BASE + path); pg2.wait_for_timeout(350); n += 1
                    for kind, s, d in pg2.evaluate(STATE_JS[st]): issues.setdefault((path + ' [' + st + ']', kind, s), []).append(f'{vl}/{theme}: {d}')
                    pg2.close()
                pg.close()
        ctx.close()
    b.close()
print(f'{n} page states checked at {len(VIEWS)} window sizes x 2 themes; {len(issues)} distinct findings')
for (path, kind, s), v in issues.items(): print(f'- {path} | {kind} | {s} | x{len(v)} | e.g. {v[0]}')
if '--json' in sys.argv: json.dump([{'page': a, 'kind': k, 'where': s, 'count': len(v), 'examples': v[:4]} for (a, k, s), v in issues.items()], open(sys.argv[sys.argv.index('--json') + 1], 'w'), indent=1)
sys.exit(1 if issues else 0)
