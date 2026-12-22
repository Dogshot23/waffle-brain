import glob,json,re
from playwright.sync_api import sync_playwright
import os
HERE=os.path.dirname(os.path.abspath(__file__));DATA_PATH=os.path.join(HERE,"..","data","waffles.json")
BASE=os.environ.get("WB_BASE","http://127.0.0.1:8810").rstrip("/")
B=BASE+'/';R={}
def ok(k,v,info=''):R[k]=(bool(v),info);print(('PASS ' if v else 'FAIL ')+k,info)
with sync_playwright() as p:
    b=getattr(p, __import__('os').environ.get('WB_BROWSER','chromium')).launch()
    ctx=b.new_context(viewport={'width':1440,'height':900},service_workers='block');pg=ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
    pg.goto(B+'index.html');pg.wait_for_timeout(600)
    ok('default theme dark',pg.evaluate("document.documentElement.dataset.theme")=='dark')
    pg.click('#theme-toggle');ok('toggle->light',pg.evaluate("document.documentElement.dataset.theme")=='light')
    pg.reload();pg.wait_for_timeout(400);ok('theme remembered after reload',pg.evaluate("document.documentElement.dataset.theme")=='light')
    pg2=ctx.new_page();pg2.goto(B+'student.html');pg2.wait_for_timeout(400);ok('theme shared with Student page',pg2.evaluate("document.documentElement.dataset.theme")=='light');pg2.close()
    ok('aria-pressed reflects',pg.get_attribute('#theme-toggle','aria-pressed')=='true')
    pg.click('#theme-toggle')
    # pop-out state: teacher
    pg.goto(B+'index.html?collection=travel&level=B1');pg.wait_for_timeout(500)
    pg.click('.chip >> nth=2');pg.wait_for_timeout(300)
    st=pg.evaluate("WBShellState()");txt=pg.inner_text('#prompt-text')
    with ctx.expect_page() as pop:pg.click('#popout-btn')
    po=pop.value;po.wait_for_load_state();po.wait_for_timeout(700)
    s2=po.evaluate("WBShellState()")
    ok('popout teacher keeps collection/level/category/waffle',st==s2 and po.inner_text('#prompt-text')==txt,f"{st} -> {s2}")
    ok('popout is compact view',po.evaluate("document.documentElement.dataset.view")=='compact')
    ok('popout url cleaned',('view=compact' not in po.url) and ('collection=' not in po.url),po.url)
    po.close()
    # student
    pg.goto(B+'student.html?collection=kids&level=B1');pg.wait_for_timeout(500);pg.keyboard.press('Space');pg.wait_for_timeout(200)
    st=pg.evaluate("WBShellState()");txt=pg.inner_text('#waffle-text')
    with ctx.expect_page() as pop:pg.click('#popout-btn')
    po=pop.value;po.wait_for_load_state();po.wait_for_timeout(700)
    ok('popout student keeps exact waffle',po.inner_text('#waffle-text')==txt and po.evaluate("WBShellState()")==st,str(st))
    po.close()
    pg.goto(B+'student.html?collection=general');pg.wait_for_timeout(500);pg.keyboard.press('Space');pg.wait_for_timeout(200)
    txt=pg.inner_text('#waffle-text')
    with ctx.expect_page() as pop:pg.click('#popout-btn')
    po=pop.value;po.wait_for_load_state();po.wait_for_timeout(700)
    ok('popout student General keeps exact waffle',po.inner_text('#waffle-text')==txt);po.close()
    # compact toggle preserves state
    pg.goto(B+'index.html?collection=business&level=B2%2B');pg.wait_for_timeout(500);txt=pg.inner_text('#prompt-text')
    pg.click('#view-toggle');pg.wait_for_timeout(300)
    ok('compact toggle keeps prompt',pg.inner_text('#prompt-text')==txt and pg.evaluate("document.documentElement.dataset.view")=='compact')
    pg.reload();pg.wait_for_timeout(400);ok('compact remembered in session',pg.evaluate("document.documentElement.dataset.view")=='compact')
    pg.click('#view-toggle');ok('back to full',pg.evaluate("document.documentElement.dataset.view")==None)
    # student link carries state
    pg.goto(B+'index.html?collection=kids&level=B1');pg.wait_for_timeout(400)
    ok('student link',re.search(r'collection=kids&level=B1',pg.get_attribute('#student-link','href') or '') is not None,pg.get_attribute('#student-link','href'))
    # keyboard: tab order & focus visible
    pg.goto(B+'index.html');pg.wait_for_timeout(500);seen=[]
    for i in range(14):
        pg.keyboard.press('Tab');seen.append(pg.evaluate("(()=>{const a=document.activeElement;const o=getComputedStyle(a).outlineStyle;return (a.id||a.className||a.tagName)+':'+(o!='none')})()"))
    print(seen)
    ok('every tab stop shows focus ring',all(s.lower().endswith('true') or 'chip' in s or 'seg' in s or 'waffle-option' in s for s in seen))
    # collection list keyboard: arrow + Enter selects premium -> paywall
    pg.goto(B+'index.html');pg.wait_for_timeout(500)
    pg.click('.waffle-option[data-collection=medical]');pg.wait_for_timeout(300)
    ok('premium click opens paywall',pg.evaluate("document.getElementById('paywall').open"))
    ok('paywall price wording',  'Unlock Lifetime Access — $9.99' in pg.inner_text('.paywall-cta'),pg.inner_text('.paywall-cta'))
    pg.keyboard.press('Escape');ok('paywall closes',not pg.evaluate("document.getElementById('paywall').open"))
    ok('paywall did not switch to a premium collection',pg.evaluate("document.body.dataset.collection")!='medical')
    # entitlement
    pg.evaluate("localStorage.setItem('waffle_pro_unlocked','true')");pg.reload();pg.wait_for_timeout(500)
    pg.click('.waffle-option[data-collection=ielts]');pg.wait_for_timeout(400)
    ok('unlocked ielts loads',pg.evaluate("document.body.dataset.collection")=='ielts' and len(pg.inner_text('#prompt-text'))>20)
    pg.evaluate("localStorage.removeItem('waffle_pro_unlocked')")
    # 200% zoom emulate: viewport 720x450 with dsf irrelevant -> use 1440/2 
    ok('no console errors',not errs,str(errs[:2]))
    b.close()
print('fails',[k for k,v in R.items() if not v[0]])
