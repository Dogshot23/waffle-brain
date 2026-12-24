"""Sidebar / zoom / short-window layout regression test.

Two kinds of test, reported separately and NEVER mixed up:
  SIMULATED  (default, headless, ~1 min): reduced viewport sizes with the matching device-pixel ratio. This is a good proxy for zoom (the page sees
             the same CSS-pixel window) but it is NOT real browser zoom.
  REAL ZOOM  (WB_REAL_ZOOM=1, opens visible Chromium windows for a few minutes): genuine browser zoom. The zoom level is written into a Chromium
             profile before launch, so it goes through the browser's own zoom code. Run it before each release.
Usage: python tests/zoom_layout.py [--shots DIR] ; WB_REAL_ZOOM=1 python tests/zoom_layout.py ; WB_BASE=http://127.0.0.1:PORT
"""
import os, sys, json, math, shutil, tempfile
from playwright.sync_api import sync_playwright
BASE = os.environ.get('WB_BASE', 'http://127.0.0.1:9434').rstrip('/')
REAL = os.environ.get('WB_REAL_ZOOM') == '1'
SHOTS = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
ZOOMS = [1, 1.25, 1.5, 1.75, 2, 2.5, 3]
SCREENS = [(1366, 768), (1536, 864), (1920, 1080), (2560, 1440)]
SHORT = [(420, 700), (360, 520), (500, 380), (1280, 400), (1280, 500), (1280, 600), (1280, 700), (1440, 560), (1100, 450)]

SIDEBAR_JS = """() => {
  const out = [], b = document.querySelector('.board'), root = document.documentElement;
  const desktop = innerWidth >= 1000 && root.getAttribute('data-view') !== 'compact';
  if (!b || !desktop) return { desktop: false, out };
  const bs = getComputedStyle(b), br = b.getBoundingClientRect();
  if (br.height < innerHeight - 2) out.push('cream panel shorter than the window (' + Math.round(br.height) + ' < ' + innerHeight + ')');
  if (b.scrollHeight > b.clientHeight + 1 && !/(auto|scroll)/.test(bs.overflowY)) out.push('list taller than the cream panel and the panel cannot scroll (' + b.scrollHeight + ' > ' + b.clientHeight + ', overflow-y ' + bs.overflowY + ')');
  const els = [...b.querySelectorAll('.waffle-option,.waffle-group,.board-foot,.board-cam,.logo-link')].filter(e => e.getClientRects().length);
  for (const e of els) { e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(), bb = b.getBoundingClientRect();
    if (r.bottom > bb.bottom + 1 || r.top < bb.top - 1) { out.push('not on the cream panel: "' + (e.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 28) + '"'); continue; }
    const t = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 8)); if (t && !b.contains(t)) out.push('something covers: "' + (e.textContent || '').trim().slice(0, 28) + '"'); }
  b.scrollTop = 0; scrollTo(0, 0);
  if (b.scrollWidth > b.clientWidth + 1) out.push('sidebar scrolls sideways');
  return { desktop: true, out, options: els.length };
}"""
PAGE_JS = """() => {
  const out = [], de = document.documentElement;
  if (de.scrollWidth > de.clientWidth + 1) out.push('page scrolls sideways (' + de.scrollWidth + ' > ' + de.clientWidth + ')');
  for (const sel of ['#next-btn', '#prompt-card', '#level-seg']) { const e = document.querySelector(sel); if (!e || !e.getClientRects().length) continue; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) out.push(sel + ' has no size'); if (r.right > innerWidth + 1 || r.left < -1) out.push(sel + ' sticks out sideways'); }
  scrollTo(0, 0); return out;
}"""
COMPACT_JS = """async () => {
  const out = [], t = document.querySelector('.waffle-trigger'); if (!t || !t.getClientRects().length) return out; t.click(); await new Promise(r => setTimeout(r, 80));
  const l = document.querySelector('.waffle-list'); if (l && !l.hidden) { const r = l.getBoundingClientRect(); if (!/(auto|scroll)/.test(getComputedStyle(l).overflowY) && l.scrollHeight > l.clientHeight + 1) out.push('Collection list cannot scroll');
    if (r.right > innerWidth + 1 || r.left < -1) out.push('Collection list sticks out sideways'); const last = l.querySelector('.waffle-option:last-child'); if (last) { last.scrollIntoView({ block: 'nearest' }); const q = last.getBoundingClientRect(), lr = l.getBoundingClientRect(); if (q.bottom > lr.bottom + 1) out.push('last Collection unreachable in the list'); } }
  t.click(); return out; }"""

def run_case(pg, label, shot=None):
    probs = []; rep = pg.evaluate(SIDEBAR_JS); probs += rep['out']; probs += pg.evaluate(PAGE_JS)
    if not rep['desktop']: probs += pg.evaluate(COMPACT_JS)
    if shot: pg.screenshot(path=shot)
    return probs, rep.get('desktop')

def open_page(ctx, path, theme, compact):
    pg = ctx.new_page()
    js = "try{localStorage.setItem('wb_theme','" + theme + "');" + ("sessionStorage.setItem('wb_view','compact');" if compact else "sessionStorage.removeItem('wb_view');") + "}catch(e){}"
    pg.add_init_script(js)
    pg.goto(BASE + path); pg.wait_for_timeout(500); return pg

def matrix(cases_launch, label_kind):
    total = fails = 0; bad = []
    for lab, launch in cases_launch:
        ctx, close = launch()
        try:
            for mode, path in (('teacher', '/index.html'), ('student', '/student.html')):
                for theme in ('dark', 'light'):
                    for compact in (False, True):
                        if compact and (lab.endswith('short') or 'x400' in lab or 'x450' in lab): pass
                        pg = open_page(ctx, path, theme, compact); shot = None
                        if SHOTS and mode == 'teacher' and theme == 'dark' and not compact: os.makedirs(SHOTS, exist_ok=True); shot = os.path.join(SHOTS, f"{label_kind}_{lab.replace(' ', '_').replace('%','pct')}.png")
                        probs, desk = run_case(pg, lab, shot); total += 1
                        if probs: fails += 1; bad.append((lab, mode, theme, 'compact' if compact else 'auto', probs[:3]))
                        pg.close()
        finally: close()
    return total, fails, bad

def sim_launch(p, w, h, z):
    def go():
        b = p.chromium.launch(); c = b.new_context(viewport={'width': round(w / z), 'height': round(h / z)}, device_scale_factor=z); return c, b.close
    return go
def real_launch(p, w, h, z):
    def go():
        d = tempfile.mkdtemp(); os.makedirs(d + '/Default'); json.dump({'partition': {'default_zoom_level': {'x': math.log(z) / math.log(1.2)}}}, open(d + '/Default/Preferences', 'w'))
        c = p.chromium.launch_persistent_context(d, headless=False, no_viewport=True, args=[f'--window-size={w},{h}', '--window-position=0,0'])
        def close(): c.close(); shutil.rmtree(d, ignore_errors=True)
        return c, close
    return go

with sync_playwright() as p:
    if REAL:
        print('REAL BROWSER ZOOM (visible Chromium windows). Window sizes stand in for screen resolutions.')
        cases = [(f'{w}x{h} zoom{int(z*100)}pct', real_launch(p, w, h, z)) for (w, h) in SCREENS[:3] for z in ZOOMS]; kind = 'real'
    else:
        print('SIMULATED reduced viewports (NOT real browser zoom). Run with WB_REAL_ZOOM=1 for real zoom.')
        cases = [(f'{w}x{h} at {int(z*100)}pct', sim_launch(p, w, h, z)) for (w, h) in SCREENS for z in ZOOMS]
        cases += [(f'{w}x{h} short', sim_launch(p, w, h, 1)) for (w, h) in SHORT]; kind = 'sim'
    total, fails, bad = matrix(cases, kind)
print(f'{kind.upper()}: {total} page checks, {fails} with problems')
seen = {}
for lab, mode, theme, comp, pr in bad: seen.setdefault(pr[0], []).append(f'{lab} {mode}/{theme}/{comp}')
for k, v in seen.items(): print(f'  PROBLEM x{len(v)}: {k}\n     e.g. {v[0]}')
print('FAILS', fails); sys.exit(1 if fails else 0)
