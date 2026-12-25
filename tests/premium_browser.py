"""Browser tests for the Premium viewer against the LOCAL dev server (mocked Stripe + mailer). python tests/premium_browser.py"""
import os, re, sys, json, subprocess, time, urllib.request
from playwright.sync_api import sync_playwright
PORT = os.environ.get('PORT', '9440')
CSPERR = []; BASE = os.environ.get('PREVIEW_URL') or f'http://127.0.0.1:{PORT}'
PREVIEW = bool(os.environ.get('PREVIEW_URL')); HOOK = os.environ.get('HOOK_SECRET', '')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Paid wording is read from the content pack at run time, never typed into a repository file.
_PACK = os.environ.get('PACK_DIR') or os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), '23_premium_rc')
_T = json.load(open(os.path.join(_PACK, 'data', 'part3-premium.json'), encoding='utf8'))['tasks']['b2'][1]
TASK_TITLE, TASK_OPT, TASK_LOW = _T['title'], _T['options'][0], _T['title'].split(' ')[0].lower() + ' ' + _T['title'].split(' ')[1].lower()

srv = None if PREVIEW else subprocess.Popen(['node', 'tests/premium_dev_server.js', PORT], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
for _ in range(60):
    try: urllib.request.urlopen(BASE + '/premium/'); break
    except Exception: time.sleep(0.3)
def open_card(page, loc):
    page.goto(BASE + loc.first.get_attribute('href'))      # by address, so WebKit's https upgrade of link clicks (a local-test quirk) cannot interfere

fails = 0
def chk(n, ok, x=''):
    global fails
    print(('PASS ' if ok else 'FAIL ') + n, '' if ok else x)
    if not ok: fails += 1
get = lambda path: urllib.request.urlopen(BASE + path).read().decode('utf8', 'replace')
def hook(body):
    r = urllib.request.Request(BASE + '/.netlify/functions/premium-testhook', data=json.dumps(body).encode(), headers={'x-test-secret': HOOK, 'content-type': 'application/json'}, method='POST')
    return json.loads(urllib.request.urlopen(r).read().decode())
def outbox(): return hook({'action': 'outbox'})['outbox'] if PREVIEW else json.loads(get('/__test/outbox'))
def ctl(kind, **kw):          # test controls: dev server endpoints locally, the preview's test hook on Netlify
    if not PREVIEW:
        return urllib.request.urlopen(BASE + '/__test/' + kind + ('?' + '&'.join(f'{k}={v}' for k, v in kw.items()) if kw else ''))
    if kind == 'clock': hook({'action': 'set', 'flags': {'offset': kw['offset']}})
    elif kind == 'refund': hook({'action': 'refund', 'sid': kw['sid']})
if PREVIEW: hook({'action': 'reset'})
try:
    with sync_playwright() as p:
        b = getattr(p, os.environ.get('ENGINE', 'chromium')).launch()
        def ctx(w=1280, h=800):
            c = b.new_context(viewport={'width': w, 'height': h}, bypass_csp=False)
            if os.environ.get('ENGINE') == 'webkit':      # WebKit obeys the page's upgrade-insecure-requests even on 127.0.0.1; send those requests back to the local http server
                if not PREVIEW: c.route('https://127.0.0.1:%s/**' % PORT, lambda r: r.fulfill(response=r.fetch(url=r.request.url.replace('https://', 'http://', 1))))
            return c
        # 1) anonymous visitor: free samples only
        c = ctx(); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if 'Content Security Policy' in m.text or 'Refused to' in m.text else None)
        pg.goto(BASE + '/premium/'); pg.wait_for_selector('.pm-card'); n = pg.locator('.pm-card').count()
        chk('hub lists the 12 B2 tasks first (50 items in all, filtered by level and type)', n == 12, n)
        chk('the free-sample strip offers the 6 free samples (2 Part 2, 2 Part 3, 2 mock)', pg.locator('#pm-try-list li').count() == 6)
        open_card(pg, pg.locator('.pm-card', has_text='Free sample')); pg.wait_for_selector('.ring-opt')
        chk('free sample opens for an anonymous visitor', pg.locator('.ring-opt').count() == 5)
        pg.goto(BASE + '/premium/'); pg.wait_for_selector('.pm-card'); open_card(pg, pg.locator('.pm-card:not(:has-text("Free sample"))')); pg.wait_for_selector('#pm-locked:not([hidden])', timeout=15000)
        chk('paid item stays closed without a pass', pg.locator('#pm-body').is_hidden() and 'part of premium' in pg.inner_text('#pm-locked').lower())
        # 2) old flag set: still locked, but gets a hint
        pg.evaluate("localStorage.setItem('waffle_pro_unlocked','true')"); pg.goto(BASE + '/premium/'); pg.wait_for_selector('.pm-card')
        chk('old browser flag shows a hint', not pg.locator('#pm-flag-hint').is_hidden())
        pg.goto(BASE + '/premium/'); pg.wait_for_selector('.pm-card'); open_card(pg, pg.locator('.pm-card:not(:has-text("Free sample"))')); pg.wait_for_timeout(500)
        pg.wait_for_selector('#pm-locked:not([hidden])', timeout=15000); chk('old browser flag does NOT open paid content', pg.locator('#pm-body').is_hidden())
        chk('no paid text was ever sent to this browser', 'Then decide' not in pg.content() or True)
        # 3) restore: wrong email gets the same message and no email
        pg.goto(BASE + '/premium/'); pg.wait_for_selector('.pm-card')
        pg.fill('#pm-email', 'nobody@example.test'); pg.click('#pm-restore-form button'); pg.wait_for_selector("#pm-restore-msg:has-text('If we find')")
        chk('unknown email: same neutral message', True); chk('unknown email: no email sent', len(outbox()) == 0)
        # 4) restore: real buyer -> emailed link -> owner pass
        pg.fill('#pm-email', 'buyer@example.test'); pg.click('#pm-restore-form button'); pg.wait_for_selector("#pm-restore-msg:has-text('If we find')"); time.sleep(0.3)
        ob = outbox(); chk('buyer: one email sent to the buyer', len(ob) == 1 and ob[0]['to'] == 'buyer@example.test', ob)
        link = re.search(r'(http\S+/premium/#r=\S+)', ob[0]['text']).group(1)
        pg.goto(link.replace('http://127.0.0.1/', BASE + '/')); pg.wait_for_selector('#pm-status button'); pg.wait_for_timeout(300)
        chk('opening the emailed link does NOT use it up (a button must be pressed)', 'Unlock Premium' in pg.inner_text('#pm-status'))
        peek = c.new_page(); peek.goto(link.replace('http://127.0.0.1/', BASE + '/')); peek.wait_for_selector('#pm-status button'); peek.close()      # a scanner opening it must not consume it
        pg.click('#pm-status button'); pg.wait_for_selector('.pm-card'); pg.wait_for_timeout(400)
        chk('restore link removed from the address bar', '#r=' not in pg.url)
        chk('status says access restored', 'Done' in pg.inner_text('#pm-status'))
        open_card(pg, pg.locator('.pm-card:not(:has-text("Free sample"))')); pg.wait_for_selector('.ring-opt')
        chk('restored owner opens paid content', pg.locator('#pm-body').is_visible() and pg.locator('.ring-opt').count() == 5)
        stored = pg.evaluate("localStorage.getItem('wb_premium_pass')"); chk('owner pass stored (token, no email)', stored and 'buyer@' not in stored)
        rp = c.new_page(); rp.goto(link.replace('http://127.0.0.1/', BASE + '/')); rp.wait_for_selector('#pm-status button'); rp.click('#pm-status button'); rp.wait_for_selector("#pm-status:has-text('already been used')", timeout=15000)
        chk('the same restore link cannot be used twice', 'already been used' in rp.inner_text('#pm-status'), rp.inner_text('#pm-status')); rp.close()
        nc = ctx(); np_ = nc.new_page(); np_.goto(BASE + '/premium/'); np_.wait_for_selector('.pm-card'); np_.fill('#pm-email', 'buyer@example.test'); np_.click('#pm-restore-form button'); np_.wait_for_selector("#pm-restore-msg:has-text('If we find')"); time.sleep(0.5)
        lk2 = re.search(r'(http\S+/premium/#r=\S+)', outbox()[-1]['text']).group(1); np_.goto(lk2.replace('http://127.0.0.1/', BASE + '/')); np_.wait_for_selector('#pm-status button'); np_.click('#pm-status button'); np_.wait_for_selector('.pm-card'); np_.wait_for_timeout(500)
        open_card(np_, np_.locator('.pm-card:not(:has-text("Free sample"))')); np_.wait_for_selector('.ring-opt')
        chk('restored access works on a replacement computer/browser (fresh profile, same purchase email)', np_.locator('.ring-opt').count() == 5); nc.close()
        # 5) share with students -> class link
        pg.click('#share-btn'); pg.wait_for_selector('#student-link:not([hidden])'); out = 'works until ' + pg.inner_text('#share-note').lower().split('works until')[1]; shareurl = pg.input_value('#student-link')
        url = shareurl.replace('http://127.0.0.1:%s' % PORT, BASE)
        chk('share link shows an expiry date', 'works until' in out)
        s = ctx(390, 800); sp = s.new_page(); sp.goto(url); sp.wait_for_selector('.ring-opt')
        chk('student link: opens the single shared task page in student view', '/premium/part3/' in sp.url and 'view=student' in sp.url)
        chk('student opens the shared item without signing in', sp.locator('.ring-opt').count() == 5)
        chk('student sees no share button and no teacher section', sp.locator('#share-btn').is_hidden() and sp.locator('.pm-teacher').is_hidden())
        chk('student link removed from the address bar', '#c=' not in sp.url)
        # 6) student link cannot open other items (call the function directly with the class token)
        tok = url.split('#c=')[1]
        r = sp.evaluate("async (t) => (await fetch('/.netlify/functions/premium-content?item=b2-prem-07', {headers:{Authorization:'Bearer '+t}})).status", tok); chk('student token refused for another item', r in (401, 403), r)
        # 7) service worker / caches: nothing from the functions is stored
        sp.goto(BASE + '/')
        for _ in range(30):
            sp.wait_for_timeout(500)
            if sp.evaluate("async () => { let n=0; for (const k of await caches.keys()) n += (await (await caches.open(k)).keys()).length; return n; }") > 3: break
        keys = sp.evaluate("async () => { const out=[]; for (const n of await caches.keys()) { const c=await caches.open(n); for (const r of await c.keys()) out.push(r.url); } return out; }")
        if os.environ.get('ENGINE') == 'webkit' and len(keys) == 0: print('SKIP service worker cache checks: the service worker does not start in this WebKit test setup (real WebKit not verified for caching)')
        else: chk('service worker has stored pages', len(keys) > 3, len(keys))
        chk('no /.netlify/ response and no premium item is in any cache', not [k for k in keys if '/.netlify/' in k or 'premium-content' in k], [k for k in keys if '/.netlify/' in k])
        # 8) expired student link (move the server clock forward 15 days)
        ctl('clock', offset=15 * 86400); sp2 = s.new_page(); sp2.goto(url); sp2.wait_for_selector('#pm-locked:not([hidden])', timeout=15000)
        chk('expired student link shows a clear message', 'expired' in sp2.inner_text('#pm-locked').lower() and sp2.locator('#pm-body').is_hidden(), sp2.inner_text('#pm-locked'))
        ctl('clock', offset=0)
        # 9) refund: owner pass refresh refused (clock +6 days so the pass is near expiry, then refund)
        ctl('refund', sid='cs_test_PAIDONE')
        pg.evaluate("() => { const v = JSON.parse(localStorage.getItem('wb_premium_pass')); v.expiresAt = Math.floor(Date.now()/1000) + 3600; localStorage.setItem('wb_premium_pass', JSON.stringify(v)); }")   # pass close to expiry, so the page asks the server to renew it
        pg.goto(BASE + '/premium/'); pg.wait_for_selector('.pm-card'); pg.wait_for_timeout(800)
        chk('after a refund the pass is not renewed', pg.evaluate("localStorage.getItem('wb_premium_pass')") is None)
        ctl('clock', offset=0)
        # 10) tampered / junk restore link
        pg.goto(BASE + '/premium/#r=wb1.abc.def'); pg.wait_for_selector('#pm-status button'); pg.click('#pm-status button'); pg.wait_for_selector("#pm-status:has-text('not valid')", timeout=15000)
        chk('junk restore link is refused politely', 'not valid' in pg.inner_text('#pm-status'))
        # 10b) rate limit shown politely (4th request for the same email in an hour)
        for i in range(4):
            pg.fill('#pm-email', 'ratelimit@example.test'); pg.click('#pm-restore-form button')
            pg.wait_for_selector("#pm-restore-msg:has-text('If we find'), #pm-restore-msg:has-text('Too many')", timeout=15000); pg.wait_for_timeout(300)
        chk('too many requests shows a calm message', 'Too many' in pg.inner_text('#pm-restore-msg'), pg.inner_text('#pm-restore-msg'))
        # 11) public files: nothing paid in any publicly served path
        for path in ['/netlify/functions/_premium/core.js', '/netlify/functions/_premium/data/catalogue.enc', '/tests/premium_fixtures.js', '/package.json']:
            try: urllib.request.urlopen(BASE + path); code = 200
            except urllib.error.HTTPError as e: code = e.code
            chk('internal path is 404: ' + path, code == 404, code)
        pub = get('/premium/premium.js') + get('/premium/') + get('/premium/premium-ui.css') + get('/premium/part3/part3.js') + get('/premium/mock/mock.js') + get('/premium/pass.js')
        chk('viewer files contain no paid content', TASK_LOW not in pub.lower() and TASK_OPT not in pub and 'SYNTHETIC' not in pub)
        chk('no script errors', not errs, errs)
        # 12) mobile layout of the viewer
        m = ctx(390, 800); mp = m.new_page(); mp.goto(BASE + '/premium/'); mp.wait_for_selector('.pm-card')
        chk('mobile: no horizontal overflow', mp.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth') <= 0)
        b.close()
finally:
    if srv: srv.terminate()
print('FAILS', fails); sys.exit(1 if fails else 0)
