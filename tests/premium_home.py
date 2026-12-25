"""Homepage and Cambridge hub: the Premium offer is visible, the free paths are untouched, the notice behaves."""
import os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('WB_BASE', 'http://127.0.0.1:8810'); fails = 0
def chk(n, ok, d=''):
    global fails
    print(('PASS ' if ok else 'FAIL ') + n, '' if ok else d)
    if not ok: fails += 1
with sync_playwright() as p:
    b = p.chromium.launch()
    def page(w=1366, h=800, init=None):
        c = b.new_context(viewport={'width': w, 'height': h})
        if init: c.add_init_script(init)
        return c, c.new_page()
    # free visitor
    c, pg = page(); pg.goto(BASE + '/', wait_until='networkidle')
    chk('tab to Premium Cambridge visible', pg.locator('.pc-products a.pc-prem[href="/premium/"]').is_visible())
    chk('free Cambridge tab still first-class', pg.locator('.pc-products a[href="/cambridge/"]').is_visible())
    chk('sidebar Premium link visible on desktop', pg.locator('a.board-prem[href="/premium/"]').is_visible())
    chk('sidebar free Cambridge link still visible', pg.locator('a.board-cam[href="/cambridge/"]').is_visible())
    chk('no notice for a free visitor', pg.locator('#prem-note').is_hidden())
    chk('no horizontal overflow', pg.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth') <= 0)
    pg.evaluate("document.querySelector('li.waffle-option[data-collection=ielts]').click()"); pg.wait_for_timeout(300)
    txt = pg.locator('#paywall').inner_text()
    chk('paywall describes Premium Cambridge practice', 'Premium Cambridge practice' in txt and '25' in txt)
    chk('paywall tells existing buyers they do not pay again', 'do not pay again' in txt)
    chk('paywall link to /premium/', pg.locator('#paywall a[href="/premium/"]').count() == 1)
    c.close()
    # existing lifetime customer (old flag, no pass)
    c, pg = page(init="localStorage.setItem('waffle_pro_unlocked','true')"); pg.goto(BASE + '/', wait_until='networkidle')
    chk('existing customer sees the notice', pg.locator('#prem-note').is_visible() and 'No extra payment' in pg.locator('#prem-note').inner_text())
    chk('notice links to /premium/', pg.locator('#prem-note-link').get_attribute('href') == '/premium/')
    pg.click('#prem-note-close'); pg.reload(wait_until='networkidle')
    chk('dismissed notice stays dismissed', pg.locator('#prem-note').is_hidden())
    c.close()
    # already unlocked Premium Cambridge: no nagging
    c, pg = page(init="localStorage.setItem('waffle_pro_unlocked','true');localStorage.setItem('wb_premium_pass','x')"); pg.goto(BASE + '/', wait_until='networkidle')
    chk('no notice once Premium Cambridge is unlocked', pg.locator('#prem-note').is_hidden()); c.close()
    # right after buying: the notice links to the one-click unlock (checkout code is untouched; the return is simulated here)
    c, pg = page(); pg.route('**/.netlify/functions/verify-checkout*', lambda r: r.fulfill(status=200, content_type='application/json', body='{"paid":true}'))
    pg.goto(BASE + '/?session_id=cs_test_a1B2c3', wait_until='networkidle'); pg.wait_for_timeout(500)
    chk('new buyer: the notice confirms payment and links to the one-click unlock', pg.locator('#prem-note').is_visible() and 'Payment confirmed' in pg.locator('#prem-note').inner_text() and pg.locator('#prem-note-link').get_attribute('href') == '/premium/?session_id=cs_test_a1B2c3', pg.locator('#prem-note-link').get_attribute('href'))
    chk('new buyer: the session id is removed from the address bar', 'session_id' not in pg.url)
    c.close()
    c, pg = page(); pg.route('**/.netlify/functions/verify-checkout*', lambda r: r.fulfill(status=200, content_type='application/json', body='{"paid":true}'))
    pg.goto(BASE + '/?session_id=not-a-real-id', wait_until='networkidle'); pg.wait_for_timeout(300)
    chk('a malformed session id never becomes a link', pg.locator('#prem-note-link').get_attribute('href') == '/premium/'); c.close()
    # "See how to unlock Premium" opens the existing unlock box and nothing else
    c, pg = page(); pg.goto(BASE + '/?unlock=premium', wait_until='networkidle'); pg.wait_for_timeout(300)
    chk('?unlock=premium opens the unlock box', pg.evaluate("document.getElementById('paywall').open")); chk('and removes itself from the address', 'unlock=' not in pg.url); c.close()
    # phone
    for w in (320, 390):
        c, pg = page(w, 800); pg.goto(BASE + '/', wait_until='networkidle')
        chk(f'phone {w}: Premium tab visible', pg.locator('a.pc-prem').is_visible())
        chk(f'phone {w}: no sideways scroll', pg.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth') <= 0)
        chk(f'phone {w}: sidebar Premium link hidden (tab is used)', pg.locator('a.board-prem').is_hidden()); c.close()
    # Student mode stays free and clean
    c, pg = page(); pg.goto(BASE + '/student.html', wait_until='networkidle')
    chk('student page has no Premium Cambridge link', pg.locator('a[href="/premium/"]').count() == 0 or pg.locator('a.board-prem').is_hidden()); c.close()
    # Cambridge hub
    c, pg = page(); pg.goto(BASE + '/cambridge/', wait_until='networkidle')
    chk('hub: Premium tab visible', pg.locator('a.hub-prem[href="/premium/"]').is_visible())
    chk('hub: free practice links still present', pg.locator('a[href="/cambridge/practice/mock/"]').count() >= 1)
    chk('hub: block explains existing buyers do not pay again', 'do not pay again' in pg.locator('.hub-premcam').inner_text() and 'no new payment' in pg.locator('.hub-premium').inner_text())
    c.close()
    for w in (320, 390):
        c, pg = page(w, 800); pg.goto(BASE + '/cambridge/', wait_until='networkidle')
        chk(f'hub {w}: no sideways scroll', pg.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth') <= 0); c.close()
    b.close()
print('FAILS', fails); sys.exit(1 if fails else 0)
