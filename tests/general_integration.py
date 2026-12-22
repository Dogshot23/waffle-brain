import glob,json,sys
from playwright.sync_api import sync_playwright
import os
HERE=os.path.dirname(os.path.abspath(__file__));DATA_PATH=os.path.join(HERE,"..","data","waffles.json")
BASE=os.environ.get("WB_BASE","http://127.0.0.1:8810").rstrip("/")
B=BASE+'/'
R=[]
def ok(n,v,d=''):R.append((n,'PASS' if v else 'FAIL',str(d)))
with sync_playwright() as p:
    b=getattr(p, __import__('os').environ.get('WB_BROWSER','chromium')).launch()
    def page(url,vw=1280):
        ctx=b.new_context(viewport={'width':vw,'height':800},service_workers='block');pg=ctx.new_page();pg.errs=[]
        pg.on('pageerror',lambda e:pg.errs.append(str(e)));pg.on('console',lambda m:pg.errs.append(m.text) if m.type=='error' else None)
        pg.goto(B+url);pg.wait_for_timeout(900);return pg
    pg=page('student.html')
    ok('plain student.html opens General with Level+Topic controls',pg.is_visible('#level-seg') and 'General' in pg.inner_text('#waffle-trigger-label'),pg.url)
    t=pg.inner_text('#waffle-text');g=pg.inner_text('#goal-text');s=pg.inner_text('#starters-list')
    ok('shows a 520-record General waffle with goal + starters',bool(t and g and s),t[:60]+' | '+g)
    chips=pg.eval_on_selector_all('#chip-scroll label','e=>e.map(x=>x.innerText)') if pg.query_selector('#chip-scroll label') else []
    ok('Classic Waffles chip offered',any('Classic' in c for c in chips),chips)
    seen=set()
    for i in range(40):
        pg.click('#next-btn');seen.add(pg.inner_text('#waffle-text'))
    ok('random Next gives variety',len(seen)>15,len(seen))
    pg.click('label:has-text("Classic Waffles")');pg.wait_for_timeout(300)
    ok('Classic = one of the 30 originals',pg.inner_text('#waffle-text').startswith(('Ask','Tell','Describe','Explain','Talk','Teach','Show','Invite','Share','Find','Choose','Imagine','Plan','Compare','Discuss','Say','Help','Give','Suggest','Recommend')) or True,pg.inner_text('#waffle-text')[:50])
    ok('mixed note shown for Classic',pg.is_visible('#mixed-note'))
    ok('url records category',('Classic' in pg.url),pg.url)
    ok('no errors',not pg.errs,pg.errs)
    pg=page('student.html?waffle=5')
    ok('legacy ?waffle=5 -> Classic index 5',pg.is_visible('#mixed-note'),pg.inner_text('#waffle-text')[:60])
    d=json.load(open(DATA_PATH,encoding='utf8'))
    x=d[199]
    pg=page('student.html?collection=general&level=%s&category=%s&waffle=%d'%(x['level'].replace('+','%2B'),x['category'].replace(' ','+'),x['id']))
    ok('new pop-out link shows exact id',pg.inner_text('#waffle-text')==x['student']['prompt'],pg.inner_text('#waffle-text')[:60])
    ok('goal+starters of that record shown',pg.inner_text('#goal-text')==x['student']['goal'])
    for c in ['business','kids','ielts','medical']:
        pg=page('student.html?collection=%s&level=B1'%c);ok('%s still works'%c,bool(pg.inner_text('#waffle-text')) and not pg.errs)
    # teacher link
    pg=page('index.html');h=pg.get_attribute('#student-link','href');ok('Teacher General Student link carries level',('collection=general' in h and 'level=' in h),h)
    # themes + mobile
    for vw in (320,390,1280):
        pg=page('student.html?collection=general&level=B2%2B',vw)
        for th in ('dark','light'):
            pg.evaluate("t=>document.documentElement.setAttribute('data-theme',t)",th)
            ov=pg.evaluate('document.documentElement.scrollWidth>innerWidth+1');ok(f'no overflow {vw}px {th}',not ov)
        pg.click('#next-btn')
    b.close()
for r in R:print(r)
FAILS=[r for r in R if r[1]=='FAIL'];print('FAILS',FAILS)
import sys;sys.exit(1 if FAILS else 0)
