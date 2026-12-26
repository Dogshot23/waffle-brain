"""Real browser zoom (125/150/200 %) on the B1 Preliminary pages and the Cambridge hub, strictly sequential (one visible Chromium window at a time).
python tests/zoom_b1.py   Env: WB_BASE (default http://127.0.0.1:9482, serve the repo root first), ZOOMS"""
import os, sys, json, math, shutil, tempfile, gc, time
from playwright.sync_api import sync_playwright
BASE = os.environ.get('WB_BASE', 'http://127.0.0.1:9482').rstrip('/'); ZOOMS = [float(z) for z in os.environ.get('ZOOMS', '1.25,1.5,2').split(',')]
SCREENS = [(1366, 768), (1920, 1080)]
PAGES = [('cambridge_hub', '/cambridge/', None), ('b1_hub', '/cambridge/b1-preliminary/', None), ('b1_part1', '/cambridge/b1-preliminary-speaking-part-1/', None), ('b1_part2', '/cambridge/b1-preliminary-speaking-part-2/#b1-07', 'part2'),
         ('b1_part3', '/cambridge/b1-preliminary-speaking-part-3/', None), ('b1_part4', '/cambridge/b1-preliminary-speaking-part-4/', None), ('b1_mock', '/cambridge/b1-preliminary-mock-test/', 'mock')]
fails = 0; n = 0
def chk(name, ok, x=''):
    global fails, n; n += 1; print(('PASS ' if ok else 'FAIL ') + name, '' if ok else x, flush=True)
    if not ok: fails += 1
def persistent(p, w, h, z):
    d = tempfile.mkdtemp(); os.makedirs(d + '/Default'); json.dump({'partition': {'default_zoom_level': {'x': math.log(z) / math.log(1.2)}}}, open(d + '/Default/Preferences', 'w'))
    c = p.chromium.launch_persistent_context(d, headless=False, no_viewport=True, args=[f'--window-size={w},{h}', '--window-position=0,0']); return c, d
with sync_playwright() as p:
    c, d = persistent(p, 1366, 768, 1.0); pg = c.pages[0] if c.pages else c.new_page(); pg.goto('about:blank'); OS = pg.evaluate('devicePixelRatio'); c.close(); shutil.rmtree(d, ignore_errors=True)
    print('display scale', OS, flush=True)
    for (w, h) in SCREENS:
        for z in ZOOMS:
            c, d = persistent(p, w, h, z)
            try:
                c.add_init_script("localStorage.setItem('wb_theme','dark')"); pg = c.pages[0] if c.pages else c.new_page()
                for name, path, kind in PAGES:
                    lab = f'{w}x{h} zoom{int(z*100)} {name}'; pg.goto(BASE + path); pg.wait_for_timeout(1200)
                    info = pg.evaluate('({dpr: devicePixelRatio, w: innerWidth, sw: document.documentElement.scrollWidth, h1: !!document.querySelector("h1")})')
                    chk(lab + ' really zoomed', abs(info['dpr'] / OS - z) < 0.06, info); chk(lab + ': no sideways scroll', info['sw'] <= info['w'] + 1, info)
                    if kind == 'part2':
                        pg.wait_for_function('()=>{const i=document.querySelector("#b1-07 .photo img");return i&&i.complete&&i.naturalWidth>0}', timeout=15000)
                        r = pg.evaluate('(() => { const t = document.querySelector("#b1-07"), i = t.querySelector(".photo img").getBoundingClientRect(), tm = t.querySelector("[data-timer]").getBoundingClientRect(); return {photo: i.width >= 110 && i.height >= 70 && i.right <= innerWidth + 1, timer_w: tm.right <= innerWidth + 1 && tm.left >= 0}; })()')
                        chk(lab + ': photograph and timer inside the window', all(r.values()), r)
                        pg.click('#b1-07 [data-act="present"]'); pg.wait_for_timeout(900)
                        fs = pg.evaluate('(() => { const st = document.querySelector("#b1-07 .stage"); const on = st.classList.contains("is-present"); const tm = st.querySelector("[data-timer]"); tm.scrollIntoView({block: "end"}); const t = tm.getBoundingClientRect(), i = st.querySelector(".photo img").getBoundingClientRect(), s = st.getBoundingClientRect(); return {on, stage: s.width > 400 && s.height > 250, timer_reachable: t.bottom <= innerHeight + 1 && t.right <= innerWidth + 1 && t.top >= 0, photo_visible: i.width >= 110 && i.height >= 70 && i.right <= innerWidth + 1, ph: Math.round(i.height)}; })()')
                        chk(lab + ': full screen shows stage, photograph and timer', fs['on'] and fs['stage'] and fs['timer_reachable'] and fs['photo_visible'], fs)
                        pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
                    if kind == 'mock':
                        ok = pg.evaluate('(() => { const b = document.querySelector("button, a.btn"); return !!b; })()'); chk(lab + ': has controls', ok)
            finally: c.close(); shutil.rmtree(d, ignore_errors=True); gc.collect(); time.sleep(1)
print(f'CHECKS {n} FAILS {fails}'); sys.exit(1 if fails else 0)
