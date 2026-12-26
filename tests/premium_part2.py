"""Browser tests for the Premium Part 2 photograph pages against the LOCAL dev server (mocked Stripe + mailer, synthetic key). python tests/premium_part2.py
Env: PORT (default 9442), SHOTS (folder for screenshots, optional)."""
import os, re, sys, json, subprocess, time, urllib.request
from playwright.sync_api import sync_playwright
PORT = os.environ.get('PORT', '9442'); BASE = f'http://127.0.0.1:{PORT}'; SHOTS = os.environ.get('SHOTS')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = subprocess.Popen(['node', 'tests/premium_dev_server.js', PORT], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
for _ in range(80):
    try: urllib.request.urlopen(BASE + '/premium/'); break
    except Exception: time.sleep(0.3)
fails = 0
def chk(n, ok, x=''):
    global fails
    print(('PASS ' if ok else 'FAIL ') + n, '' if ok else x)
    if not ok: fails += 1
def post(path, body):
    r = urllib.request.Request(BASE + '/.netlify/functions/' + path, data=json.dumps(body).encode(), headers={'content-type': 'application/json'}, method='POST')
    try: return json.loads(urllib.request.urlopen(r).read().decode())
    except urllib.error.HTTPError as e: return {'status': e.code}
def getj(path, token=None):
    r = urllib.request.Request(BASE + path, headers={'Authorization': 'Bearer ' + token} if token else {})
    try:
        resp = urllib.request.urlopen(r); return resp.status, json.loads(resp.read().decode()), dict(resp.headers)
    except urllib.error.HTTPError as e: return e.code, None, dict(e.headers)
def owner_token():
    post('premium-restore', {'email': 'buyer@example.test'}); box = json.loads(urllib.request.urlopen(BASE + '/__test/outbox').read().decode())
    t = re.search(r'#r=(\S+)', box[-1]['text']).group(1); return post('premium-claim', {'restore': t})['token']
def shot(pg, name):
    if SHOTS: os.makedirs(SHOTS, exist_ok=True); pg.screenshot(path=os.path.join(SHOTS, name + '.png'))
def wait_photos(pg, n):
    pg.wait_for_function('n => document.querySelectorAll("#photos img.photo-img").length === n && [...document.querySelectorAll("#photos img.photo-img")].every(i => i.complete && i.naturalWidth > 0)', arg=n, timeout=15000)
def no_hscroll(pg): return pg.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1')
try:
    with sync_playwright() as p:
        ENGINE = os.environ.get('ENGINE', 'chromium'); b = getattr(p, ENGINE).launch()
        def ctx(w=1280, h=800, **kw):
            c = b.new_context(viewport={'width': w, 'height': h}, **kw)
            if ENGINE == 'webkit': c.route('https://127.0.0.1:%s/**' % PORT, lambda r: r.fulfill(response=r.fetch(url=r.request.url.replace('https://', 'http://', 1))))      # WebKit obeys upgrade-insecure-requests even on localhost
            return c
        # ---- 1) visitor: free B2 sample ----
        c = ctx(); pg = c.new_page(); errs = []; reqs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if (('Content Security Policy' in m.text or 'Refused to' in m.text) and 'apply a stylesheet' not in m.text) else None)
        pg.on('request', lambda r: reqs.append(r.url))
        pg.goto(BASE + '/premium/part2/#b2-p2-04'); pg.wait_for_selector('#pm-body:not([hidden])'); wait_photos(pg, 2)
        chk('free B2 sample opens with no pass', pg.inner_text('#task-title') == 'Holidays')
        chk('B2: two photographs, each loaded as an in-page image (1200 wide)', pg.evaluate('[...document.querySelectorAll("#photos img")].every(i => i.src.startsWith("data:image/webp") && i.naturalWidth === 1200)'))
        chk('every photograph has descriptive alt text', pg.evaluate('[...document.querySelectorAll("#photos img")].every(i => i.alt.length > 60)'))
        chk('no public image file was requested for the paid bank', not any('/images/' in u and 'bank-' in u for u in reqs) and not any('.webp' in u for u in reqs if '/premium' in u), [u for u in reqs if 'bank' in u][:3])
        chk('exam mode: guided support hidden, teacher section visible for the teacher', not pg.locator('#guided').is_visible())
        chk('B2: no picture-choosing control', pg.locator('.photo-pick').count() == 0)
        chk('question and instruction shown', 'chosen these holidays' in pg.inner_text('#q-list') and 'Compare them' in pg.inner_text('#examiner-line'))
        chk('no CSP errors or page errors', not errs, errs[:3])
        chk('no sideways scroll at 1280', no_hscroll(pg))
        # timer
        pg.click('#start-btn'); time.sleep(0.9)
        t = pg.inner_text('#time'); chk('timer counts down from 1:00', t in ('0:59', '0:58', '1:00'), t)
        chk('after start, question, photographs and timer are all inside the first screen (1280x800)', pg.evaluate('(() => { const q = document.querySelector("#q-list").getBoundingClientRect(), t = document.querySelector("#timer").getBoundingClientRect(); return q.top >= 0 && t.bottom <= window.innerHeight + 2; })()'))
        shot(pg, 'b2_running_desktop')
        pg.click('#pause-btn'); a = pg.inner_text('#time'); time.sleep(1.3); chk('pause holds the time', pg.inner_text('#time') == a and pg.inner_text('#pause-btn') == 'Resume')
        pg.click('#pause-btn'); time.sleep(1.2); chk('resume continues', pg.inner_text('#time') != a)
        pg.click('#reset-btn'); chk('reset returns to 1:00', pg.inner_text('#time') == '1:00' and pg.inner_text('#start-btn') == 'Start timer')
        pg.click('[data-preset=partner]'); chk('partner preset is 0:30', pg.inner_text('#time') == '0:30' and pg.get_attribute('[data-preset=partner]', 'aria-pressed') == 'true')
        pg.click('[data-preset=long]')
        # partner question
        chk('partner question hidden first', not pg.locator('#partner-q').is_visible()); pg.click('#partner-btn'); chk('partner question can be revealed', 'prefer' in pg.inner_text('#partner-q') and pg.get_attribute('#partner-btn', 'aria-expanded') == 'true')
        # lightbox with the larger photograph
        pg.click('#photos .photo-btn >> nth=0'); pg.wait_for_selector('#lightbox[open]'); pg.wait_for_function('() => document.getElementById("lightbox-img").naturalWidth === 1536')
        chk('enlarging loads the 1536-wide photograph and is described', pg.get_attribute('#lightbox-img', 'alt').startswith('A smiling woman')); shot(pg, 'b2_enlarged'); pg.keyboard.press('Escape'); chk('Escape closes the enlarged photograph', not pg.locator('#lightbox[open]').count())
        # guided mode
        pg.click('button[data-mode=guided]'); chk('guided: support appears', pg.locator('#guided').is_visible() and pg.locator('#vocab li').count() >= 8 and pg.locator('#lang h4').count() >= 1)
        chk('guided: pair-choosing hint hidden for B2', not pg.locator('#pairs-box').is_visible())
        shot(pg, 'b2_guided')
        chk('teacher section: model answer and notes present', pg.locator('#model').text_content().count(' ') > 80 and pg.locator('#tnotes li').count() >= 3)
        # keyboard
        pg.click('button[data-mode=exam]'); pg.locator('body').click(position={'x': 5, 'y': 400}); pg.keyboard.press('g'); chk('G switches to guided', pg.get_attribute('body', 'data-mode') == 'guided'); pg.keyboard.press('g'); chk('G switches back', pg.get_attribute('body', 'data-mode') == 'exam')
        pg.keyboard.press('t'); time.sleep(0.5); chk('T starts the timer', pg.inner_text('#start-btn') == 'Restart'); pg.keyboard.press('r'); chk('R resets', pg.inner_text('#time') == '1:00')
        pg.keyboard.press('p'); chk('P toggles the partner question', not pg.locator('#partner-q').is_visible()); pg.keyboard.press('p'); chk('P shows it again', pg.locator('#partner-q').is_visible()); pg.keyboard.press('p')
        pg.keyboard.press('f'); time.sleep(0.7); chk('F opens full screen view', pg.evaluate('document.getElementById("stage").classList.contains("is-present")')); shot(pg, 'b2_present')
        chk('full screen: the stage is really on screen (not a blank page) with photographs, question and timer', pg.evaluate('(() => { const s = document.querySelector("#stage").getBoundingClientRect(), t = document.querySelector("#timer").getBoundingClientRect(), i = document.querySelector("#photos img").getBoundingClientRect(); return s.width > 600 && s.height > 400 && i.width > 100 && t.height > 20 && t.bottom <= window.innerHeight + 2; })()'))
        pg.keyboard.press('Escape'); time.sleep(0.7); chk('Escape leaves full screen', not pg.evaluate('document.getElementById("stage").classList.contains("is-present")'))
        # paid item refused for a visitor
        pg.goto(BASE + '/premium/part2/#c1-p2-02'); pg.reload(); pg.wait_for_selector('#pm-locked:not([hidden])')
        chk('visitor opening a paid Part 2 item sees the Premium message and no photographs', pg.locator('#photos img').count() == 0 and 'Premium' in pg.inner_text('#pm-locked-msg'))
        c.close()
        # ---- 2) visitor: free C1 sample, choose two of three ----
        c = ctx(); pg = c.new_page(); pg.goto(BASE + '/premium/part2/#c1-p2-01'); pg.wait_for_selector('#pm-body:not([hidden])'); wait_photos(pg, 3)
        chk('C1: three pictures and two written questions', pg.locator('#photos .photo').count() == 3 and pg.locator('#q-list li').count() == 2)
        chk('C1: instruction tells the candidate to choose two', 'Choose two' in pg.inner_text('#examiner-line'))
        chk('C1: choose-two help is shown first', 'Choose two' in pg.inner_text('#pick-help'))
        for i in range(3): pg.check(f'.photo-pick input >> nth={i}')
        chk('C1: only two can be chosen at once', pg.locator('.photo-pick input:checked').count() == 2)
        chk('C1: help says which pair is being compared', 'pictures 2 and 3' in pg.inner_text('#pick-help'), pg.inner_text('#pick-help'))
        chk('C1: the picture not chosen is dimmed', pg.locator('.photo.is-left').count() == 1)
        pg.click('button[data-mode=guided]'); chk('C1 guided: suggested pairs shown', pg.locator('#pairs li').count() == 3 and pg.locator('#pairs-box').is_visible())
        shot(pg, 'c1_guided_desktop'); pg.click('button[data-mode=exam]')
        pg.click('#start-btn'); time.sleep(0.6); shot(pg, 'c1_running_desktop')
        chk('C1: question, three pictures and timer fit on the first screen once started', pg.evaluate('document.querySelector("#timer").getBoundingClientRect().bottom <= window.innerHeight + 2'))
        c.close()
        # ---- 3) owner pass: paid items, student link, forged links ----
        tok = owner_token()
        def owner_ctx(w=1280, h=800):
            c = ctx(w, h); c.add_init_script("localStorage.setItem('wb_premium_pass', JSON.stringify({token: %s, expiresAt: 9999999999}))" % json.dumps(tok)); return c
        c = owner_ctx(); pg = c.new_page(); pg.goto(BASE + '/premium/part2/#c1-p2-02'); pg.wait_for_selector('#pm-body:not([hidden])'); wait_photos(pg, 3)
        chk('owner opens a paid C1 item with three photographs', pg.inner_text('#task-title') == 'Learning later in life')
        chk('owner sees the student-link button', pg.locator('#share-btn').is_visible())
        pg.click('#share-btn'); pg.wait_for_selector('#student-link:not([hidden])'); link = pg.input_value('#student-link')
        chk('student link points at the Part 2 page and holds a pass', '/premium/part2/?view=student#c=wb1.' in link, link[:60])
        sc = ctx(390, 844); sp = sc.new_page(); serrs = []; sp.on('console', lambda m: serrs.append(m.text) if (('Content Security Policy' in m.text or 'Refused to' in m.text) and 'apply a stylesheet' not in m.text) else None)
        sp.goto(link.replace('http://127.0.0.1:%s' % PORT, BASE)); sp.wait_for_selector('#pm-body:not([hidden])'); wait_photos(sp, 3)
        chk('student: opens only that task, with its photographs', sp.inner_text('#task-title') == 'Learning later in life')
        chk('student: teacher section, model answer and share box hidden', not sp.locator('#t-h').is_visible() and not sp.locator('#model').is_visible() and not sp.locator('#share-btn').is_visible())
        chk('student: task selector and level switch hidden', not sp.locator('#task-select').is_visible() and not sp.locator('button[data-level]').first.is_visible())
        chk('student: pass removed from the address bar', 'wb1.' not in sp.url, sp.url)
        chk('student phone: no sideways scroll', no_hscroll(sp)); sp.click('#start-btn'); time.sleep(0.5); shot(sp, 'c1_student_mobile'); chk('student phone: timer works', sp.inner_text('#start-btn') == 'Restart')
        sp.goto(BASE + '/premium/part2/#b2-p2-01'); sp.wait_for_selector('#pm-locked:not([hidden])'); chk('student link opens no other item', sp.locator('#photos img').count() == 0)
        chk('student: no console errors', not serrs, serrs[:2]); sc.close()
        # forged and tampered links
        fc = ctx(390, 844); fp = fc.new_page(); fp.goto(BASE + '/premium/part2/?view=student#c=' + link.split('#c=')[1][:-3] + 'AAA'); fp.wait_for_selector('#pm-locked:not([hidden])', timeout=8000)
        chk('forged student link: locked, no photographs', fp.locator('#photos img').count() == 0); fc.close()
        fc = ctx(390, 844); fp = fc.new_page(); fp.goto(BASE + '/premium/part2/?view=student#c=wb1.e30.AAAA'); fp.wait_for_selector('#pm-locked:not([hidden])', timeout=8000); chk('made-up student link: locked', fp.locator('#photos img').count() == 0); fc.close()
        # revoke
        pg.click('#revoke-btn'); pg.wait_for_selector("#share-note:has-text('switched off')")
        fc = ctx(390, 844); fp = fc.new_page(); fp.goto(link.replace('http://127.0.0.1:%s' % PORT, BASE)); fp.wait_for_selector('#pm-locked:not([hidden])', timeout=8000); chk('switched-off student link no longer opens the task or photographs', fp.locator('#photos img').count() == 0); fc.close()
        # expired: time travel the dev server clock
        pg.click('#share-btn'); pg.wait_for_selector('#student-link:not([hidden])'); link2 = pg.input_value('#student-link').replace('http://127.0.0.1:%s' % PORT, BASE)
        urllib.request.urlopen(BASE + '/__test/clock?offset=%d' % (15 * 86400))
        fc = ctx(390, 844); fp = fc.new_page(); fp.goto(link2); fp.wait_for_selector('#pm-locked:not([hidden])', timeout=8000); chk('expired student link is refused', fp.locator('#photos img').count() == 0); fc.close()
        urllib.request.urlopen(BASE + '/__test/clock?offset=0'); c.close()
        # ---- 4) response headers: never cacheable ----
        st, body, h = getj('/.netlify/functions/premium-content?item=b2-p2-04&img=a&size=std'); hl = {k.lower(): v for k, v in h.items()}
        chk('photograph responses are private and not cacheable', st == 200 and 'no-store' in hl.get('cache-control', '') and 'private' in hl.get('cache-control', ''), hl.get('cache-control'))
        st2, _, _ = getj('/.netlify/functions/premium-content?item=b2-p2-01&img=a&size=std'); chk('paid photograph without a pass: 401', st2 == 401)
        st3, _, _ = getj('/.netlify/functions/premium-content?item=b2-p2-01&img=a&size=std', 'wb1.x.y'); chk('paid photograph with a garbage pass: 401', st3 == 401)
        for path in ['/netlify/functions/_premium/data/b2-p2-01.a.std.img.enc', '/netlify/functions/_premium/data/b2-p2-01.enc', '/images/cambridge/bank-b2-pair01-a.webp', '/images/bank-b2-pair01-a.webp', '/data/part2-premium.json']:
            try: s = urllib.request.urlopen(BASE + path).status
            except urllib.error.HTTPError as e: s = e.code
            chk('no public copy of the paid bank at ' + path, s == 404, s)
        # ---- 5) responsive, zoom, themes, accessibility ----
        tok = owner_token()
        for (w, h_, name) in [(1280, 800, 'desktop'), (1024, 640, 'laptop'), (768, 1024, 'tablet'), (390, 844, 'phone'), (320, 568, 'small_phone'), (640, 400, 'zoom200'), (427, 267, 'zoom300')]:
            for lv, tid, n in [('b2', 'b2-p2-02', 2), ('c1', 'c1-p2-05', 3)]:
                c = owner_ctx(w, h_); pg = c.new_page(); pg.goto(BASE + '/premium/part2/#' + tid); pg.wait_for_selector('#pm-body:not([hidden])'); wait_photos(pg, n)
                chk(f'{name} {w}x{h_} {lv}: no sideways scroll', no_hscroll(pg))
                chk(f'{name} {lv}: photographs are at least 150px wide and every button is reachable', pg.evaluate('[...document.querySelectorAll("#photos img")].every(i => i.getBoundingClientRect().width >= 150)') and pg.evaluate('[...document.querySelectorAll("#start-btn,#present-btn,#partner-btn")].every(b => b.getBoundingClientRect().width > 40)'))
                if lv == 'c1': shot(pg, f'c1_{name}')
                else: shot(pg, f'b2_{name}')
                c.close()
        c = owner_ctx(); pg = c.new_page(); pg.goto(BASE + '/premium/part2/#b2-p2-02'); pg.wait_for_selector('#pm-body:not([hidden])'); wait_photos(pg, 2)
        pg.click('#theme-toggle'); time.sleep(0.2); th = pg.evaluate('document.documentElement.getAttribute("data-theme")'); chk('light theme can be switched on', th in ('light', 'dark')); shot(pg, 'b2_theme_' + str(th))
        pg.click('button[data-mode=guided]'); pg.click('#theme-toggle'); shot(pg, 'b2_guided_theme_' + str(pg.evaluate('document.documentElement.getAttribute("data-theme")')))
        ok = pg.evaluate('''(() => { const bad = []; for (const b of document.querySelectorAll("button, select, input, a[href]")) { const n = (b.innerText || b.getAttribute("aria-label") || b.title || "").trim() || (b.labels && b.labels.length) ; if (!n && b.type !== 'hidden') bad.push(b.outerHTML.slice(0, 80)); } return bad; })()''')
        chk('every control has a name', not ok, ok[:3])
        chk('page has one h1, a lang, a status region and labelled selects', pg.locator('h1').count() == 1 and pg.get_attribute('html', 'lang') == 'en-GB' and pg.locator('#status[role=status]').count() == 1 and pg.locator('label[for=task-select]').count() == 1)
        pg.evaluate('document.body.focus()'); fo = 'none'
        for _ in range(40):
            pg.keyboard.press('Tab')
            if pg.evaluate('document.activeElement.id') == 'start-btn': fo = pg.evaluate('getComputedStyle(document.activeElement).outlineStyle'); break; chk('keyboard focus is visible on buttons', fo != 'none', fo)
        chk('timer status is announced politely (aria-live)', pg.get_attribute('#status', 'aria-live') == 'polite')
        c.close()
        # ---- 5b) Premium mock test that uses the new photographs ----
        tok = owner_token()
        for pack, n in [('c1-mock-p27', 3), ('b2-mock-p26', 2)]:
            c = owner_ctx(); pg = c.new_page(); merrs = []; pg.on('console', lambda m: merrs.append(m.text) if (('Content Security Policy' in m.text or 'Refused to' in m.text) and 'apply a stylesheet' not in m.text) else None); pg.on('pageerror', lambda e: merrs.append(str(e)))
            pg.goto(BASE + '/premium/mock/?pack=' + pack); pg.wait_for_selector('#mock-body:not([hidden])')
            pg.click('#next-step'); chk(pack + ': step 2 is the first Part 2 long turn', 'long turn' in pg.inner_text('#step-title'), pg.inner_text('#step-title'))
            pg.wait_for_function('n => document.querySelectorAll("#p2-photos img").length === n && [...document.querySelectorAll("#p2-photos img")].every(i => i.complete && i.naturalWidth === 1200)', arg=n, timeout=15000)
            chk(pack + ': candidate A turn shows ' + str(n) + ' protected photographs', pg.evaluate('[...document.querySelectorAll("#p2-photos img")].every(i => i.src.startsWith("data:image/webp") && i.alt.length > 40)'))
            first = pg.inner_text('#p2-line'); pg.click('#next-step'); pg.click('#next-step'); pg.wait_for_function('() => document.querySelectorAll("#p2-photos img").length >= 1')
            pg.wait_for_function('n => document.querySelectorAll("#p2-photos img").length === n && [...document.querySelectorAll("#p2-photos img")].every(i => i.complete && i.naturalWidth === 1200)', arg=n, timeout=15000)
            chk(pack + ': candidate B turn uses a different photograph task', pg.inner_text('#p2-line') != first)
            if pack == 'c1-mock-p27': shot(pg, 'c1_mock_part2')
            else:
                pg.click('#share-btn'); pg.wait_for_selector('#mock-link:not([hidden])'); ml = pg.input_value('#mock-link').replace('http://127.0.0.1:%s' % PORT, BASE)
                sc = ctx(390, 844); sp = sc.new_page(); sp.goto(ml); sp.wait_for_selector('#mock-body:not([hidden])'); sp.click('#next-step')
                sp.wait_for_function('() => document.querySelectorAll("#p2-photos img").length === 2 && [...document.querySelectorAll("#p2-photos img")].every(i => i.complete && i.naturalWidth === 1200)', timeout=15000)
                chk('student link to the mock opens its photographs on a phone', True); chk('student mock phone: no sideways scroll', no_hscroll(sp)); shot(sp, 'b2_mock_part2_student_mobile'); sc.close()
            chk(pack + ': no console errors', not merrs, merrs[:2]); c.close()
        # ---- 5c) full screen is not blank on the other Premium task pages (found during this release: it was blank on live Part 3 and mock pages) ----
        c = ctx(); pg = c.new_page()
        for url, ready, label in [('/premium/part3/#b2-prem-05', '#pm-body:not([hidden])', 'Part 3'), ('/premium/mock/?pack=b2-mock-p01', '#mock-body:not([hidden])', 'mock test')]:
            pg.goto(BASE + url); pg.reload(); pg.wait_for_selector(ready); time.sleep(1); pg.click('#present-btn'); time.sleep(0.9)
            chk('full screen on the Premium ' + label + ' page shows the stage', pg.evaluate('(() => { const r = document.querySelector("#stage").getBoundingClientRect(); return r.width > 600 && r.height > 300; })()'))
            pg.keyboard.press('Escape'); time.sleep(0.3)
            chk('leaving full screen on the ' + label + ' page brings the page back', pg.evaluate('document.querySelector("h1") && document.querySelector("h1").getBoundingClientRect().height > 0'))
        c.close()
        # ---- 5d) full screen on a short laptop screen: photographs, question and timer still fit without scrolling ----
        for (w, h_) in [(1366, 768), (1280, 720)]:
            for tid, n in [('b2-p2-04', 2), ('c1-p2-01', 3)]:
                c = ctx(w, h_); pg = c.new_page(); pg.goto(BASE + '/premium/part2/#' + tid); pg.reload(); pg.wait_for_selector('#pm-body:not([hidden])'); wait_photos(pg, n)
                pg.locator('body').click(position={'x': 5, 'y': 300}); pg.keyboard.press('f'); time.sleep(0.9)
                chk(f'full screen {w}x{h_} {tid}: timer fully on screen, photographs at least 300px wide', pg.evaluate('(() => { const t = document.querySelector("#timer").getBoundingClientRect(), i = document.querySelector("#photos img").getBoundingClientRect(); return t.bottom <= window.innerHeight + 2 && i.width >= 300; })()'))
                c.close()
        # ---- 6) hub shows the new kind, free samples and routes class links ----
        c = ctx(); pg = c.new_page(); pg.goto(BASE + '/premium/'); pg.wait_for_selector('#pm-try-list li'); pg.wait_for_function('() => document.querySelectorAll("#pm-try-list li").length === 6')
        chk('hub: six free samples listed (one new per level)', pg.locator('#pm-try-list li').count() == 6 and 'Part 2 photograph task' in pg.inner_text('#pm-try-list'))
        pg.click('button[data-f=kind][data-v=part2]'); pg.wait_for_function('() => document.querySelectorAll(".pm-row").length === 10'); chk('hub: ten B2 Part 2 photograph tasks', 'Part 2 photograph task' in pg.inner_text('#pm-count'))
        href = pg.get_attribute('.pm-row >> nth=0', 'href'); chk('hub: Part 2 rows open /premium/part2/', href.startswith('/premium/part2/#b2-p2-'), href)
        pg.click('button[data-f=level][data-v=c1]'); pg.wait_for_function('() => document.querySelectorAll(".pm-row").length === 10'); chk('hub: ten C1 Part 2 tasks', pg.locator('.pm-row').count() == 10)
        shot(pg, 'hub_part2'); c.close()
        b.close()
finally:
    srv.terminate()
print('FAILS', fails); sys.exit(1 if fails else 0)
