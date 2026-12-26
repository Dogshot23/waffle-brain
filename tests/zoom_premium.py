"""Real browser zoom (125/150/200 %) on the Premium pages, strictly sequential: ONE visible Chromium window at a time, closed (and garbage-collected) before the next.
Local dev server, mocked Stripe/mailer. python tests/zoom_premium.py   Env: PORT (9470), SHOTS, ZOOMS (e.g. 1.25,1.5,2)"""
import os, re, sys, json, math, shutil, tempfile, subprocess, time, urllib.request, gc
from playwright.sync_api import sync_playwright
PORT = os.environ.get('PORT', '9470'); BASE = f'http://127.0.0.1:{PORT}'; SHOTS = os.environ.get('SHOTS')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ZOOMS = [float(z) for z in os.environ.get('ZOOMS', '1.25,1.5,2').split(',')]; SCREENS = [(1366, 768), (1920, 1080)]
srv = subprocess.Popen(['node', 'tests/premium_dev_server.js', PORT], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
for _ in range(80):
    try: urllib.request.urlopen(BASE + '/premium/'); break
    except Exception: time.sleep(0.3)
fails = 0; n = 0
def chk(name, ok, x=''):
    global fails, n; n += 1; print(('PASS ' if ok else 'FAIL ') + name, '' if ok else x, flush=True)
    if not ok: fails += 1
def post(path, body):
    r = urllib.request.Request(BASE + '/.netlify/functions/' + path, data=json.dumps(body).encode(), headers={'content-type': 'application/json'}, method='POST'); return json.loads(urllib.request.urlopen(r).read().decode())
post('premium-restore', {'email': 'buyer@example.test'}); box = json.loads(urllib.request.urlopen(BASE + '/__test/outbox').read().decode())
TOK = post('premium-claim', {'restore': re.search(r'#r=(\S+)', box[-1]['text']).group(1)})['token']
PAGES = [('hub', '/premium/', None), ('part2_b2', '/premium/part2/#b2-p2-06', 2), ('part2_c1', '/premium/part2/#c1-p2-02', 3), ('part3', '/premium/part3/#b2-prem-05', None), ('mock_p29', '/premium/mock/?pack=b2-mock-p29', None), ('free_cambridge', '/cambridge/', None), ('home', '/index.html', None)]
try:
    with sync_playwright() as p:
        _d = tempfile.mkdtemp(); _c = p.chromium.launch_persistent_context(_d, headless=False, no_viewport=True, args=['--window-size=1366,768']); _pg = _c.pages[0] if _c.pages else _c.new_page(); _pg.goto('about:blank'); OS = _pg.evaluate('devicePixelRatio'); _c.close(); shutil.rmtree(_d, ignore_errors=True); print('display scale (Windows) =', OS, '; zoom checks compare dpr / display scale', flush=True)
        for (w, h) in SCREENS:
            for z in ZOOMS:
                d = tempfile.mkdtemp(); os.makedirs(d + '/Default'); json.dump({'partition': {'default_zoom_level': {'x': math.log(z) / math.log(1.2)}}}, open(d + '/Default/Preferences', 'w'))
                c = p.chromium.launch_persistent_context(d, headless=False, no_viewport=True, args=[f'--window-size={w},{h}', '--window-position=0,0'])
                try:
                    c.add_init_script("localStorage.setItem('wb_premium_pass', JSON.stringify({token: %s, expiresAt: 9999999999})); localStorage.setItem('wb_theme','dark')" % json.dumps(TOK))
                    pg = c.pages[0] if c.pages else c.new_page()
                    for name, path, nph in PAGES:
                        lab = f'{w}x{h} zoom{int(z*100)} {name}'
                        pg.goto(BASE + path); pg.wait_for_timeout(900)
                        if nph:
                            try: pg.wait_for_function('n => document.querySelectorAll("#photos img.photo-img").length === n && [...document.querySelectorAll("#photos img.photo-img")].every(i => i.complete && i.naturalWidth > 0)', arg=nph, timeout=15000)
                            except Exception as e: chk(lab + ': photographs load', False, str(e)[:80]); continue
                        elif name == 'mock_p29':
                            try: pg.wait_for_selector('#mock-body:not([hidden])', timeout=15000); pg.wait_for_timeout(1500)
                            except Exception as e: chk(lab + ': mock opens', False, str(e)[:80]); continue
                        info = pg.evaluate('({zoom: window.devicePixelRatio, w: innerWidth, sw: document.documentElement.scrollWidth})')
                        chk(lab + f' really zoomed (dpr {info["zoom"]:.2f}, display scale {OS}, css width {info["w"]})', abs(info['zoom'] / OS - z) < 0.06)
                        chk(lab + ': no sideways scroll', info['sw'] <= info['w'] + 1, info)
                        if nph:
                            r = pg.evaluate('(() => { const t = document.querySelector("#timer").getBoundingClientRect(), i = [...document.querySelectorAll("#photos img")].map(x => x.getBoundingClientRect()); return {tr: t.right <= innerWidth + 1 && t.left >= 0, ph: i.every(b => b.width > 120 && b.right <= innerWidth + 1 && b.left >= -1), q: document.querySelector("#question, .question, h2") != null}; })()')
                            chk(lab + ': photographs and timer inside the window', r['tr'] and r['ph'], r)
                            pg.keyboard.press('f'); pg.wait_for_timeout(800)
                            fs = pg.evaluate('(() => { const st = document.querySelector("#stage"), tm = document.querySelector("#timer"); tm.scrollIntoView({block: "end"}); const t = tm.getBoundingClientRect(), s = st.getBoundingClientRect(); st.scrollTop = 0; const i = [...document.querySelectorAll("#photos img")].map(x => x.getBoundingClientRect()); return {on: st.classList.contains("is-present"), stage: s.width > 600 && s.height > 300, timer_reachable: t.bottom <= innerHeight + 1 && t.right <= innerWidth + 1 && t.top >= 0, photos_visible: i.every(b => b.width >= 110 && b.height >= 70 && b.right <= innerWidth + 1 && b.left >= -1), min_photo_h: Math.round(Math.min(...i.map(b => b.height)))}; })()')
                            chk(lab + ': full screen shows stage, photographs and timer on screen', fs['on'] and fs['stage'] and fs['timer_reachable'] and fs['photos_visible'], fs)
                            if SHOTS and name == 'part2_b2': os.makedirs(SHOTS, exist_ok=True); pg.screenshot(path=os.path.join(SHOTS, f'fs_{w}x{h}_z{int(z*100)}.png'))
                            pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
                        elif name == 'mock_p29':
                            fb = pg.locator('button:has-text("Full screen")')
                            if fb.count():
                                fb.first.click(); pg.wait_for_timeout(800)
                                ok = pg.evaluate('(() => { const r = document.querySelector("#stage").getBoundingClientRect(); return r.width > 600 && r.height > 300; })()')
                                chk(lab + ': full screen shows the stage', ok); pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
                        if SHOTS and name in ('hub', 'part2_b2'): os.makedirs(SHOTS, exist_ok=True); pg.screenshot(path=os.path.join(SHOTS, f'{name}_{w}x{h}_z{int(z*100)}.png'))
                finally:
                    c.close(); shutil.rmtree(d, ignore_errors=True); gc.collect(); time.sleep(1)
finally: srv.terminate()
print(f'CHECKS {n} FAILS {fails}'); sys.exit(1 if fails else 0)
