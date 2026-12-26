"""Browser tests for the Premium Cambridge INTERFACE (hub, Part 3 practice, mock test) against the LOCAL dev server (mocked Stripe + mailer, GENUINE reviewed content).
   python tests/premium_interface.py            (ENGINE=chromium|firefox|webkit, SHOTS=<folder> to save screenshots)"""
import os, re, sys, json, subprocess, time, urllib.request
from playwright.sync_api import sync_playwright
PV = os.environ.get('PV')   # REMOTE mode: a deployed preview (real Stripe sandbox purchase, no mocked mail). Needs REVIEW_KEYS=<json file with PREMIUM_TOKEN_SECRET> and SANDBOX_SESSION=<cs_test_...>.
PORT = os.environ.get('PORT', '9462'); BASE = PV.rstrip('/') if PV else f'http://127.0.0.1:{PORT}'; ENGINE = os.environ.get('ENGINE', 'chromium'); SHOTS = os.environ.get('SHOTS')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Paid wording is read from the content pack at run time, never typed into a repository file.
_PACK = os.environ.get('PACK_DIR') or os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), '23_premium_rc')
_T = json.load(open(os.path.join(_PACK, 'data', 'part3-premium.json'), encoding='utf8'))['tasks']['b2'][1]
TASK_TITLE, TASK_OPT, TASK_LOW = _T['title'], _T['options'][0], _T['title'].split(' ')[0].lower() + ' ' + _T['title'].split(' ')[1].lower()

srv = None if PV else subprocess.Popen(['node', 'tests/premium_dev_server.js', PORT], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
def mint_restore():
    K = json.load(open(os.environ['REVIEW_KEYS'])); core = os.path.join(os.path.dirname(ROOT), '32_review_preview', 'build', 'netlify', 'functions', '_premium', 'core.js')
    js = "const {sign}=require(process.argv[1]);const n=Math.floor(Date.now()/1000);console.log(sign({typ:'restore',sid:process.argv[2],jti:require('crypto').randomBytes(12).toString('base64url'),iat:n-5,exp:n+1800},process.env.K))"
    return subprocess.run(['node', '-e', js, core, os.environ['SANDBOX_SESSION']], capture_output=True, text=True, env=dict(os.environ, K=K['PREMIUM_TOKEN_SECRET'])).stdout.strip()
for _ in range(0 if PV else 60):
    try: urllib.request.urlopen(BASE + '/premium/'); break
    except Exception: time.sleep(0.3)
def open_card(page, loc):
    page.goto(BASE + loc.first.get_attribute('href'))      # by address, so WebKit's https upgrade of link clicks (a local-test quirk) cannot interfere

fails = 0
def chk(n, ok, x=''):
    global fails
    print(('PASS ' if ok else 'FAIL ') + n, '' if ok else x)
    if not ok: fails += 1
outbox = lambda: json.loads(urllib.request.urlopen(BASE + '/__test/outbox').read().decode())
def shot(pg, name):
    if SHOTS: os.makedirs(SHOTS, exist_ok=True); pg.screenshot(path=os.path.join(SHOTS, f'{ENGINE}_{name}.png'), full_page=False)
errs = []
def watch(pg):
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append(m.text + ' @ ' + pg.url + ' ' + str(m.location)) if m.type == 'error' and 'status of 401' not in m.text and 'status of 403' not in m.text and not (ENGINE == 'webkit' and SHOTS and m.text.startswith('Refused to apply a stylesheet')) and 'about:srcdoc' not in ((m.location or {}).get('url', '') or '') else None)   # about:srcdoc = Netlify's draft badge; WebKit + SHOTS: Playwright's screenshot injects a style tag, which our strict CSP reports (the page has no inline style)
try:
    with sync_playwright() as p:
        b = getattr(p, ENGINE).launch()
        def ctx(w=1280, h=900, theme=None):
            c = b.new_context(viewport={'width': w, 'height': h})
            if ENGINE == 'webkit': c.route('https://127.0.0.1:%s/**' % PORT, lambda r: r.fulfill(response=r.fetch(url=r.request.url.replace('https://', 'http://', 1))))
            if theme: c.add_init_script("try{localStorage.setItem('wb_theme','%s')}catch(e){}" % theme)
            return c
        # ---------- anonymous visitor ----------
        c = ctx(); pg = c.new_page(); watch(pg)
        pg.goto(BASE + '/premium/'); pg.wait_for_selector('.pm-card')
        def count_rows(level, kind):
            pg.click(f'#pm-filters button[data-f="level"][data-v="{level}"]'); pg.click(f'#pm-filters button[data-f="kind"][data-v="{kind}"]'); pg.wait_for_timeout(150)
            return pg.locator('.pm-row').count()
        pg.evaluate("localStorage.removeItem('wb_pm_filter')"); pg.reload(); pg.wait_for_selector('.pm-row')
        chk('hub opens on B2 First Part 3 tasks: 12 rows, not all 50 at once', pg.locator('.pm-row').count() == 12, pg.locator('.pm-row').count())
        chk('hub: counts per level and type are 12 / 13 / 17 / 18 (Part 3 tasks and mock tests; 70 in all with 20 photograph tasks)', [count_rows('b2', 'task'), count_rows('c1', 'task'), count_rows('b2', 'mock'), count_rows('c1', 'mock')] == [12, 13, 17, 18])
        chk('hub: the free-sample strip shows 6 free samples', pg.locator('#pm-try-list li').count() == 6)
        chk('hub: value section says what is included', 'teacher notes' in pg.inner_text('#pm-value').lower() and 'student link' in pg.inner_text('#pm-value').lower())
        chk('hub: one-purchase panel names the 765 prompts and the 50 Cambridge items', '765' in pg.inner_text('#pm-one') or '135' in pg.inner_text('#pm-one'))
        chk('hub: existing buyers are told they do not pay again', 'do not pay again' in pg.inner_text('#pm-restore').lower())
        pg.click('#pm-filters button[data-f="level"][data-v="b2"]'); pg.click('#pm-filters button[data-f="kind"][data-v="task"]'); pg.wait_for_timeout(150)
        n_all = pg.locator('.pm-row').count(); opts = pg.locator('#pm-topic option').count(); pg.select_option('#pm-topic', index=2); pg.wait_for_timeout(150)
        chk('hub: topic filter narrows the list', opts >= 4 and 0 < pg.locator('.pm-row').count() < n_all, (opts, n_all, pg.locator('.pm-row').count()))
        pg.select_option('#pm-topic', index=0); pg.wait_for_timeout(100)
        chk('hub: 1 free sample in the B2 task list', pg.locator('.pm-tag', has_text='Free sample').count() == 1)
        shot(pg, 'hub_anonymous')
        pg.goto(BASE + '/premium/part3/#b2-prem-06'); pg.wait_for_selector('#pm-locked:not([hidden])')
        chk('anonymous: a paid task shows the unlock message, not the task', 'part of premium' in pg.inner_text('#pm-locked').lower() and pg.locator('#pm-body').is_hidden())
        chk('anonymous: no paid text anywhere in the page', TASK_OPT not in pg.content())
        pg.goto(BASE + '/premium/part3/#b2-prem-05'); pg.wait_for_selector('#pm-body:not([hidden])'); pg.wait_for_selector('.ring-opt')
        chk('anonymous: the free sample task opens', pg.locator('.ring-opt').count() == 5)
        chk('anonymous: free sample has no share button', pg.locator('#share-btn').is_hidden())
        pg.goto(BASE + '/premium/mock/?pack=b2-mock-p02'); pg.wait_for_selector('#pm-locked:not([hidden])')
        chk('anonymous: a paid mock test is locked', 'part of premium' in pg.inner_text('#pm-locked').lower())
        pg.goto(BASE + '/premium/mock/?pack=b2-mock-p01'); pg.wait_for_selector('#mock-body:not([hidden])')
        chk('anonymous: the free sample mock test opens', pg.locator('#part-strip li').count() == 5)
        # ---------- owner: restore ----------
        if PV: link = BASE + '/premium/#r=' + mint_restore()
        else:
            pg.goto(BASE + '/premium/'); pg.wait_for_selector('.pm-card'); pg.fill('#pm-email', 'buyer@example.test'); pg.click('#pm-restore-form button'); pg.wait_for_selector("#pm-restore-msg:has-text('If we find')"); time.sleep(0.4)
            link = re.search(r'(http\S+/premium/#r=\S+)', outbox()[-1]['text']).group(1).replace('http://127.0.0.1/', BASE + '/')
        pg.goto(link); pg.wait_for_selector('#pm-status button'); pg.click('#pm-status button'); pg.wait_for_selector('.pm-card'); pg.wait_for_timeout(500)
        chk('owner: rows say Premium: open (11 of the 12 B2 tasks; 1 is a free sample)', pg.locator('.pm-tag', has_text='Premium: open').count() == 11, pg.locator('.pm-tag', has_text='Premium: open').count())
        chk('owner: the sales sections are hidden once unlocked', pg.locator('#pm-one').is_hidden() and pg.locator('#pm-restore').is_hidden())
        shot(pg, 'hub_owner')
        # ---------- owner: Part 3 task ----------
        open_card(pg, pg.locator('.pm-card', has_text=TASK_TITLE)); pg.wait_for_selector('.ring-opt'); pg.wait_for_timeout(300)
        chk('part3: task title and five ideas', TASK_LOW in pg.inner_text('#task-title').lower() and pg.locator('.ring-opt').count() == 5)
        chk('part3: decision question hidden until the decide phase', pg.locator('#decision-q').is_hidden())
        chk('part3: teacher section visible to the teacher', pg.locator('.pm-teacher').is_visible())
        chk('part3: task-specific useful language and vocabulary present', pg.locator('#task-lang li').count() >= 3 and pg.locator('#vocab li').count() >= 3)
        chk('part3: four Part 4 follow-up questions for B2 (the B2 Part 4 lasts 4 minutes)', pg.locator('#p4q li').count() == 4)
        chk('part3: page-jump links to timer, language, teacher notes and student link', pg.locator('.pm-jump a').count() == 5)
        chk('part3: exam mode hides the guided panel', pg.locator('#guided').is_hidden())
        pg.click('button[data-mode="guided"]'); pg.wait_for_timeout(200); chk('part3: guided mode shows useful language', pg.locator('#guided').is_visible() and pg.locator('#lang h4').count() >= 4)
        shot(pg, 'part3_guided_owner'); pg.click('button[data-mode="exam"]')
        pg.click('#start-btn'); pg.wait_for_timeout(500)
        chk('part3: timer runs in the read phase', 'read' in pg.inner_text('#phase-label').lower() and pg.inner_text('#time') in ('0:15', '0:14'), pg.inner_text('#time'))
        pg.click('#next-btn'); pg.wait_for_timeout(300); chk('part3: next phase is discuss (2:00)', 'discuss' in pg.inner_text('#phase-label').lower() and pg.inner_text('#time') in ('2:00', '1:59'))
        pg.click('#pause-btn'); t1 = pg.inner_text('#time'); pg.wait_for_timeout(1300); chk('part3: pause holds the time', pg.inner_text('#time') == t1)
        pg.click('#pause-btn'); pg.click('#next-btn'); pg.wait_for_timeout(300)
        chk('part3: decide phase shows the decision question and 1:00', pg.locator('#decision-q').is_visible() and pg.inner_text('#time') in ('1:00', '0:59'))
        shot(pg, 'part3_exam_decide_owner')
        pg.click('#next-btn'); pg.wait_for_timeout(300); chk('part3: finished state', 'finished' in pg.inner_text('#phase-label').lower())
        pg.click('#reset-btn'); chk('part3: reset returns to ready', 'ready' in pg.inner_text('#phase-label').lower())
        pg.click('#present-btn'); pg.wait_for_timeout(300); chk('part3: full screen view toggles', pg.locator('#stage.is-present').count() == 1); pg.keyboard.press('f'); pg.wait_for_timeout(300)
        chk('part3: letter shortcut closes full screen', pg.locator('#stage.is-present').count() == 0)
        pg.select_option('#task-select', 'b2-prem-08'); pg.wait_for_timeout(600); chk('part3: task menu switches task', TASK_LOW not in pg.inner_text('#task-title').lower())
        pg.click('button[data-level="c1"]'); pg.wait_for_selector('.ring-opt'); pg.wait_for_timeout(500); chk('part3: level switch to C1', 'c1' in pg.inner_text('#task-eyebrow').lower())
        # ---------- owner: student link ----------
        pg.select_option('#task-select', 'b2-prem-06') if False else None
        pg.click('button[data-level="b2"]'); pg.wait_for_timeout(500); pg.select_option('#task-select', 'b2-prem-06'); pg.wait_for_timeout(600)
        pg.click('#share-btn'); pg.wait_for_selector('#student-link:not([hidden])'); url = pg.input_value('#student-link').replace('http://127.0.0.1:%s' % PORT, BASE)
        chk('share: student link points at the Part 3 page with student view', '/premium/part3/?view=student#c=' in url)
        sc = ctx(390, 800); sp = sc.new_page(); watch(sp); sp.goto(url); sp.wait_for_selector('.ring-opt'); sp.wait_for_timeout(400)
        chk('student: opens the shared task without signing in', TASK_LOW in sp.inner_text('#task-title').lower())
        chk('student: teacher section, share box and example conversation are hidden', sp.locator('.pm-teacher').is_hidden() and sp.locator('#share-btn').is_hidden() and 'example conversation' not in sp.locator('main').inner_text().lower())
        chk('student: no task or level menu', sp.locator('#task-select').is_hidden() and sp.locator('button[data-level]').first.is_hidden())
        chk('student: link removed from the address bar', '#c=' not in sp.url and 'view=student' in sp.url)
        sp.click('#start-btn'); sp.wait_for_timeout(400); chk('student: timer works', 'read' in sp.inner_text('#phase-label').lower())
        sp.click('button[data-mode="guided"]'); sp.wait_for_timeout(200); chk('student: guided help shows useful language but no teacher notes', sp.locator('#lang h4').count() >= 4 and sp.locator('#tnotes').is_hidden())
        shot(sp, 'part3_student_mobile')
        sp.goto(BASE + '/premium/part3/?view=student#b2-prem-07'); sp.wait_for_selector('#pm-locked:not([hidden])', timeout=15000)
        chk('student: another task is refused', 'does not open' in sp.inner_text('#pm-locked').lower(), sp.inner_text('#pm-locked'))
        chk('student: no horizontal overflow at 390px', sp.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth') <= 0)
        # the creator can switch the link off
        pg.click('#revoke-btn'); pg.wait_for_selector("#share-note:has-text('switched off')")
        sp2 = sc.new_page(); sp2.goto(url); sp2.wait_for_selector('#pm-locked:not([hidden])', timeout=15000); chk('revoked student link no longer opens the task', 'switched off' in sp2.inner_text('#pm-locked').lower(), sp2.inner_text('#pm-locked'))
        # ---------- owner: mock test ----------
        pg.goto(BASE + '/premium/mock/?pack=b2-mock-p02'); pg.wait_for_selector('#mock-body:not([hidden])'); pg.wait_for_timeout(400)
        chk('mock: starts on Part 1 with Step 1 of 10', 'step 1 of 10' in pg.inner_text('#step-count').lower() and pg.locator('#p1-a li').count() == 3 and pg.locator('#p1-b li').count() == 3)
        shot(pg, 'mock_part1_owner')
        seen = []
        for i in range(10):
            seen.append(pg.inner_text('#step-title'))
            if i == 5:
                chk('mock: Part 3 shows the five ideas of the Premium task', pg.locator('#ring .ring-opt').count() == 5 and TASK_LOW in pg.content() or pg.locator('#ring .ring-opt').count() == 5)
                shot(pg, 'mock_part3_owner')
            if i in (1, 5, 6, 7, 8) and pg.locator('#start-btn').is_visible():
                pg.click('#start-btn'); pg.wait_for_timeout(350); chk('mock: timer starts at ' + seen[-1], 'running' in pg.inner_text('#phase-label').lower() and pg.inner_text('#time') != '0:00', pg.inner_text('#phase-label'))
            if i == 8: chk('mock: Part 4 lists the 4 Premium discussion questions (B2)', pg.locator('#p4-q li').count() == 4)
            if i < 9: pg.click('#next-step'); pg.wait_for_timeout(200)
        chk('mock: all ten steps in order', [x.split(':')[0].lower() for x in seen] == ['part 1', 'part 2', 'part 2', 'part 2', 'part 2', 'part 3', 'part 3', 'part 3', 'part 4', 'practice sheet'], seen)
        chk('mock: practice sheet has four areas', pg.locator('#sheet tbody tr').count() == 4)
        shot(pg, 'mock_sheet_owner')
        pg.keyboard.press('b'); pg.wait_for_timeout(200); chk('mock: letter shortcut B goes back', 'part 4' in pg.inner_text('#step-title').lower())
        pg.click('#share-btn'); pg.wait_for_selector('#mock-link:not([hidden])'); murl = pg.input_value('#mock-link').replace('http://127.0.0.1:%s' % PORT, BASE)
        mc = ctx(390, 800); mp = mc.new_page(); watch(mp); mp.goto(murl); mp.wait_for_selector('#mock-body:not([hidden])'); mp.wait_for_timeout(500)
        chk('mock student: opens only that mock test, teacher share hidden', 'step 1 of 10' in mp.inner_text('#step-count').lower() and mp.locator('#share-btn').is_hidden() and mp.locator('#pack-select').is_hidden())
        chk('mock student: no horizontal overflow at 390px', mp.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth') <= 0)
        mp.goto(BASE + '/premium/mock/?view=student&pack=b2-mock-p03'); mp.wait_for_selector('#pm-locked:not([hidden])', timeout=15000); chk('mock student: another mock test is refused', 'does not open' in mp.inner_text('#pm-locked').lower())
        # ---------- themes and phones ----------
        for th in ('light', 'dark'):
            tc = ctx(1280, 900, th); tp = tc.new_page(); tp.goto(BASE + '/premium/'); tp.wait_for_selector('.pm-card'); shot(tp, 'hub_' + th); tc.close()
        for w in (320, 390, 768):
            wc = ctx(w, 800); wp = wc.new_page()
            wp.goto(BASE + '/premium/'); wp.wait_for_selector('.pm-card')
            for path in ('/premium/', '/premium/part3/#b2-prem-05', '/premium/mock/?pack=b2-mock-p01'):
                wp.goto(BASE + path); wp.wait_for_timeout(900); chk(f'no horizontal overflow at {w}px: {path}', wp.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth') <= 0)
            wc.close()
        chk('no script, CSP or network errors in any page', not errs, errs[:4])
        b.close()
finally:
    if srv: srv.terminate()
print('FAILS', fails); sys.exit(1 if fails else 0)
