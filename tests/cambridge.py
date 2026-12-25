"""Release checks for the Cambridge Speaking Part 2 pages (publish build).
usage: python tests/cambridge.py [base_url]   (default $WB_BASE or http://127.0.0.1:8810)
Checkout is mocked: no payment is made, no Stripe call."""
import sys, os, re, json, glob, urllib.request, urllib.parse
from playwright.sync_api import sync_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else os.environ.get('WB_BASE', 'http://127.0.0.1:8810')).rstrip('/')
EXE = (glob.glob(r'C:/Users/adlin/AppData/Local/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-win64/chrome-headless-shell.exe') or [None])[0]
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = json.load(open(os.path.join(HERE, '..', 'data', 'cambridge-part2.json'), encoding='utf8'))
fails = []; n = 0
def chk(name, ok, detail=''):
    global n; n += 1
    if not ok: fails.append(name)
    print(('PASS ' if ok else 'FAIL ') + name, ('' if ok else detail))
def get(path):
    req = urllib.request.Request(BASE + path, headers={'User-Agent': 'wb-test'})
    try:
        with urllib.request.urlopen(req) as r: return r.status, r.read(), r.headers.get('Content-Type', '')
    except urllib.error.HTTPError as e: return e.code, b'', ''

PAGES = ['/cambridge/'] + [f'/cambridge/{e["slug"]}/' for e in DATA['exams']]
for p in PAGES:
    st, body, ct = get(p); html = body.decode('utf8', 'replace')
    chk(f'{p} 200 html', st == 200 and 'text/html' in ct)
    chk(f'{p} indexable (no noindex)', 'noindex' not in html.lower())
    chk(f'{p} no prototype banner', 'prototype' not in html.lower())
    t = re.search(r'<title>(.*?)</title>', html).group(1); d = re.search(r'name="description" content="(.*?)"', html).group(1)
    chk(f'{p} title<=65 and description<=160', len(t) <= 65 and len(d) <= 160, (len(t), len(d)))
    chk(f'{p} canonical is production URL', f'<link rel="canonical" href="https://wafflebrain.com{p}">' in html)
    chk(f'{p} one h1', len(re.findall('<h1', html)) == 1)
    chk(f'{p} analytics.js included', '<script src="/analytics.js"></script>' in html)
    chk(f'{p} no inline script/style', not re.search(r'<script(?![^>]*(src=|application/ld\+json))[^>]*>', html) and ' style="' not in html and '<style' not in html)
    ok = True
    for m in re.finditer(r'<script type="application/ld\+json">(.*?)</script>', html, re.S):
        try: json.loads(m.group(1))
        except Exception: ok = False
    chk(f'{p} JSON-LD valid', ok)
    bad = []
    for href in set(re.findall(r'(?:href|src|data-large)="(/[^"#?]*)', html)):
        if get(href)[0] != 200: bad.append(href)
    chk(f'{p} every internal link/image resolves', not bad, bad)
st, body, _ = get('/images/cambridge/og-cambridge.jpg'); chk('OG image served', st == 200 and len(body) > 20000)
st, sm, _ = get('/sitemap.xml'); sm = sm.decode()
for p in PAGES: chk(f'sitemap lists {p}', f'<loc>https://wafflebrain.com{p}</loc>' in sm)
chk('sitemap lists home + student', '<loc>https://wafflebrain.com/</loc>' in sm and '<loc>https://wafflebrain.com/student.html</loc>' in sm)
chk('robots.txt allows all + sitemap', 'Allow: /' in get('/robots.txt')[1].decode() and 'sitemap.xml' in get('/robots.txt')[1].decode())
chk('privacy mentions tab-only practice mode', 'Exam or Guided practice' in get('/privacy.html')[1].decode())

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=EXE) if EXE else getattr(p, __import__('os').environ.get('WB_BROWSER','chromium')).launch()
    def ctx(w=1440, h=900, **kw):
        kw.setdefault('bypass_csp', bool(os.environ.get('BYPASS_CSP')))   # only so the test can poll with wait_for_function
        return b.new_context(viewport={'width': w, 'height': h}, service_workers='block', **kw)
    # homepage / student navigation
    for page in ('/index.html', '/student.html'):
        c = ctx(); pg = c.new_page(); pg.goto(BASE + page); pg.wait_for_timeout(700)
        chk(f'{page} sidebar link to Cambridge visible on desktop', pg.locator('a.board-cam[href="/cambridge/"]').is_visible() and pg.locator('a.board-cam[href="/cambridge/"]').get_attribute('href') == '/cambridge/')
        chk(f'{page} footer link to Cambridge', pg.locator('footer a[href="/cambridge/"]').count() == 1)
        pg.set_viewport_size({'width': 800, 'height': 900}); pg.wait_for_timeout(300)
        chk(f'{page} tablet width: sidebar link hidden, footer link visible', (not pg.locator('a.board-cam[href="/cambridge/"]').is_visible()) and pg.locator('footer a[href="/cambridge/"]').is_visible())
        pg.set_viewport_size({'width': 390, 'height': 800}); pg.wait_for_timeout(300)
        # Footer is hidden on phones by the app's design, so phones get one quiet text link instead.
        chk(f'{page} phone: one visible Cambridge link, inside the screen, one line', pg.locator('a.board-cam[href="/cambridge/"]').is_visible() and pg.evaluate("(()=>{const r=document.querySelector('a.board-cam[href=\\'/cambridge/\\']').getBoundingClientRect();return r.bottom<=innerHeight+60&&r.height<=30&&r.left>=0&&r.right<=innerWidth})()"))
        chk(f'{page} phone: link goes to /cambridge/', pg.locator('a.board-cam[href="/cambridge/"]').get_attribute('href') == '/cambridge/')
        chk(f'{page} no horizontal overflow (phone)', pg.evaluate('document.documentElement.scrollWidth<=innerWidth'))
        c.close()
    c = ctx(); pg = c.new_page(); pg.goto(BASE + '/index.html')
    chk('home title is descriptive', 'Free speaking prompts for online English lessons' in pg.title())
    pg.goto(BASE + '/student.html'); chk('student title/description distinct from home', 'Student Mode' in pg.title() and 'Student Mode' in pg.locator('meta[name=description]').get_attribute('content'))
    c.close()
    # click-through from the home page footer and from the sidebar
    c = ctx(); pg = c.new_page(); pg.goto(BASE + '/index.html'); pg.click('a.board-cam[href="/cambridge/"]'); pg.wait_for_url('**/cambridge/'); chk('sidebar link opens Cambridge hub', pg.locator('h1').inner_text().startswith('Cambridge Speaking practice')); c.close()
    # payment path untouched: Cambridge links are plain, checkout body is empty (mocked), nothing stored
    c = ctx(); pg = c.new_page(); bodies = []
    def create(route): bodies.append(route.request.post_data); route.fulfill(status=200, content_type='application/json', body=json.dumps({'url': 'https://checkout.stripe.com/c/pay/mock'}))
    c.route('**/.netlify/functions/create-checkout', create)
    c.route('https://checkout.stripe.com/**', lambda r: r.fulfill(status=200, content_type='text/html', body='<h1>mock stripe</h1>'))
    pg.goto(BASE + '/cambridge/')
    with pg.expect_navigation(): pg.click('.hub-tab[href="/"]')
    pg.wait_for_function("document.getElementById('prompt-card').dataset.waffleId")
    chk('no from= parameter and nothing stored from Cambridge', 'from=' not in pg.url and pg.evaluate("sessionStorage.getItem('wb_from')") is None)
    pg.evaluate("document.querySelector('li.waffle-option[data-collection=medical]').click()"); pg.wait_for_timeout(200)
    pg.click('#paywall-cta'); pg.wait_for_timeout(900)
    chk('checkout request body is exactly as the original app sends it (mocked)', len(bodies) == 1 and json.loads(bodies[0] or '{}') == {}, bodies)
    chk('checkout still redirects to Stripe', 'checkout.stripe.com' in pg.url)
    c.close()
    chk('no Cambridge page links use ?from=', all('from=cambridge' not in get(p)[1].decode() for p in ('/cambridge/','/cambridge/b2-first-speaking-part-2/','/cambridge/c1-advanced-speaking-part-2/')))
    chk('payment.js and create-checkout.js identical to main', __import__('subprocess').run(['git','diff','--quiet','origin/main','--','js/payment.js','netlify/functions/create-checkout.js']).returncode == 0)
    # app unaffected: Space still moves to the next prompt on the home page
    c = ctx(); pg = c.new_page(); pg.goto(BASE + '/index.html'); pg.wait_for_function("document.getElementById('prompt-card').dataset.waffleId")
    first = pg.evaluate("document.getElementById('prompt-card').dataset.waffleId"); pg.keyboard.press('Space'); pg.wait_for_timeout(300)
    chk('home Space still draws a new prompt', pg.evaluate("document.getElementById('prompt-card').dataset.waffleId") != first); c.close()
    b.close()
print(f'\n{n} checks, {len(fails)} failed'); sys.exit(1 if fails else 0)
