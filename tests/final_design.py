"""Final design release candidate: product tabs, refined Cambridge hub, one Premium panel. Free stays free; payment untouched."""
import os, re, sys, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('WB_BASE', 'http://127.0.0.1:9431').rstrip('/')
fails = 0
def chk(name, ok, extra=''):
    global fails
    print(('PASS ' if ok else 'FAIL ') + name, '' if ok else extra)
    if not ok: fails += 1
with sync_playwright() as p:
    b = p.chromium.launch()
    for vw, vh, tag in [(1280, 800, 'desktop'), (390, 844, 'mobile')]:
        for th in ('dark', 'light'):
            c = b.new_context(viewport={'width': vw, 'height': vh}); c.add_init_script("localStorage.setItem('wb_theme','%s')" % th)
            pg = c.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto(BASE + '/', wait_until='networkidle'); T = f'[{tag} {th}]'
            tabs = pg.locator('.pc-products .pc-tab')
            chk(T + ' home: four product tabs (prompts, free Cambridge, Premium Cambridge, guides)', tabs.count() == 4)
            chk(T + ' home: tab links', [tabs.nth(i).get_attribute('href') for i in range(4)] == ['/', '/cambridge/', '/premium/', '/cambridge/guides/'])
            chk(T + ' home: Guides tab visible', tabs.nth(3).is_visible())
            chk(T + ' home: Premium Cambridge tab visible', tabs.nth(2).is_visible())
            if tag == 'mobile':
                chk(T + ' home: Free label visible on the Cambridge tab', pg.locator('.pc-cam .pc-free').is_visible())
                y_nav = pg.locator('.pc-products').bounding_box()['y']; y_sel = pg.locator('#waffle-select').bounding_box()['y']
                chk(T + ' home: product navigation above the Collection selector', y_nav < y_sel, (y_nav, y_sel))
            chk(T + ' home: no horizontal overflow', pg.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth') <= 0)
            if tag == 'desktop':
                lab = pg.evaluate("[...document.querySelectorAll('#waffle-list li[data-collection=cambridge]')].map(e=>e.textContent)")
                chk(T + ' sidebar entry is Cambridge Prompt Cards', len(lab) == 1 and 'Cambridge Prompt Cards' in lab[0], lab)
            pg.goto(BASE + '/cambridge/', wait_until='networkidle')
            chk(T + ' hub: one h1', pg.locator('h1').count() == 1)
            chk(T + ' hub: exam selector shows FCE and CAE', 'FCE' in pg.locator('#hub-levels').inner_text() and 'CAE' in pg.locator('#hub-levels').inner_text())
            chk(T + ' hub: mock feature and start link', pg.locator('.hub-mock a.hub-btn[href="/cambridge/practice/mock/"]').is_visible())
            chk(T + ' hub: Free label on Cambridge tab', pg.locator('.hub-tab.is-on .hub-free').is_visible())
            chk(T + ' hub: Guides tab visible', pg.locator('.hub-guides').is_visible())
            txt = pg.locator('main').inner_text()
            chk(T + ' hub: Premium panel shows 765 and $9.99', '765 Premium prompts' in txt and '$9.99' in txt)
            chk(T + ' hub: no "Being investigated" or planned features', not re.search(r'investigat|planned|coming soon.*premium|not promised', txt, re.I) or 'B1 Preliminary practice is coming' in txt and not re.search(r'investigat|not promised', txt, re.I))
            chk(T + ' hub: exactly one Premium panel', pg.locator('.hub-premium').count() == 1)
            chk(T + ' hub: no horizontal overflow', pg.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth') <= 0)
            chk(T + ' hub: images load', pg.evaluate("[...document.images].filter(i=>i.offsetParent&&i.complete&&i.naturalWidth==0).length") == 0)
            pg.click('.hub-lv[data-lv=c1]')
            vis = pg.evaluate("[...document.querySelectorAll('.hub-cards .exam-card[data-lv]')].filter(e=>!e.hidden).map(e=>e.dataset.lv)")
            chk(T + ' hub: C1 filter shows only C1 cards', vis and set(vis) == {'c1'}, vis)
            chk(T + ' hub: aria-pressed updates', pg.get_attribute('.hub-lv[data-lv=c1]', 'aria-pressed') == 'true' and pg.get_attribute('.hub-lv[data-lv=all]', 'aria-pressed') == 'false')
            pg.click('.hub-lv[data-lv=all]')
            chk(T + ' hub: Both exams shows every card', pg.evaluate("[...document.querySelectorAll('.hub-cards .exam-card[data-lv]')].every(e=>!e.hidden)"))
            nm = pg.evaluate("[...document.querySelectorAll('a,button')].filter(e=>e.offsetParent&&!(e.textContent||'').trim()&&!e.getAttribute('aria-label')&&!e.title).length")
            chk(T + ' hub: every link/button has a name', nm == 0, nm)
            pg.keyboard.press('Tab'); f = pg.evaluate("document.activeElement.tagName")
            chk(T + ' hub: keyboard focus reaches the page', f in ('A', 'BUTTON'))
            chk(T + ' no script errors', not errs, errs)
            c.close()
    # no-JS: all cards visible, selector hidden
    c = b.new_context(java_script_enabled=False); pg = c.new_page(); pg.goto(BASE + '/cambridge/')
    chk('no-JS hub: all cards visible, selector hidden', pg.locator('.hub-cards .exam-card').count() >= 7 and not pg.locator('#hub-levels').is_visible())
    c.close()
    # free pages stay free: no paywall on any free activity, existing Pro flag untouched
    c = b.new_context(); pg = c.new_page()
    for u in ['/cambridge/practice/mock/', '/cambridge/practice/interview/', '/cambridge/practice/discussion/', '/cambridge/b2-first-speaking-part-2/', '/cambridge/c1-advanced-speaking-part-3/']:
        r = pg.goto(BASE + u); chk('free page opens, no paywall: ' + u, r.status == 200 and pg.locator('dialog#paywall').count() == 0)
    pg.goto(BASE + '/'); pg.evaluate("localStorage.setItem('waffle_pro_unlocked','true')"); pg.reload(wait_until='networkidle')
    pg.evaluate("document.querySelector('li.waffle-option[data-collection=cambridge]').click()"); pg.wait_for_timeout(300)
    chk('existing Pro flag still opens Cambridge Prompt Cards, no paywall', not pg.evaluate("document.getElementById('paywall').open"))
    c.close(); b.close()
print('FAILS', fails); sys.exit(1 if fails else 0)
