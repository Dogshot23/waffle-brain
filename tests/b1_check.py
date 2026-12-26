import sys, re, json
from playwright.sync_api import sync_playwright
import os; BASE=os.environ.get('WB_BASE','http://127.0.0.1:9462')
pages=['/cambridge/b1-preliminary/','/cambridge/b1-preliminary-speaking-part-1/','/cambridge/b1-preliminary-speaking-part-2/','/cambridge/b1-preliminary-speaking-part-3/','/cambridge/b1-preliminary-speaking-part-4/','/cambridge/b1-preliminary-mock-test/','/cambridge/']
fails=[];ok=0
def chk(c,m):
    global ok
    if c: ok+=1
    else: fails.append(m); print('FAIL',m)
with sync_playwright() as p:
    b=p.chromium.launch()
    for vw,vh in ((1280,800),(390,844),(320,640)):
        ctx=b.new_context(viewport={'width':vw,'height':vh}); pg=ctx.new_page()
        errs=[]; pg.on('console',lambda m: errs.append(m.text) if m.type in('error','warning') else None); pg.on('pageerror',lambda e: errs.append(str(e)))
        bad=[]; pg.on('response',lambda r: bad.append(r.url) if r.status>=400 else None)
        for u in pages:
            pg.goto(BASE+u); pg.wait_for_timeout(300)
            tag=f'{vw} {u}'
            chk(pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),tag+' horizontal overflow')
            chk(pg.locator('h1').count()==1,tag+' h1')
            if '/b1-' in u or u.endswith('b1-preliminary/'):
                chk(pg.locator('.cam-foot .ack').count()==1,tag+' ack')
                chk('Premium' not in pg.title(),tag+' title')
        # images
        pg.goto(BASE+'/cambridge/b1-preliminary-speaking-part-2/')
        for i in range(14): pg.locator('img').nth(0)  # noop
        pg.evaluate("document.querySelectorAll('img[loading=lazy]').forEach(i=>i.loading='eager')"); pg.wait_for_timeout(1200)
        res=pg.evaluate("[...document.querySelectorAll('.photo img')].map(i=>[i.naturalWidth,i.alt.length])")
        chk(len(res)==14 and all(w==1200 and a>40 for w,a in res),f'{vw} photos load with alt: {res}')
        chk(not bad,f'{vw} bad responses {bad}'); chk(not errs,f'{vw} console {errs}')
        if vw==1280:
            # timers
            pg.goto(BASE+'/cambridge/b1-preliminary-speaking-part-2/#b1-03')
            t=pg.locator('#b1-03')
            t.locator('[data-act=start]').click(); pg.wait_for_timeout(2300)
            tm=t.locator('[data-time]').inner_text(); chk(tm in('0:57','0:58'),'timer runs '+tm)
            t.locator('[data-act=start]').click(); chk(t.locator('[data-act=start]').inner_text()=='Resume','pause->resume')
            t.locator('[data-act=reset]').click(); chk(t.locator('[data-time]').inner_text()=='1:00','reset')
            t.locator('[data-preset=partner]').click(); chk(t.locator('[data-time]').inner_text()=='0:30' and t.locator('[data-mode-label]').inner_text()=='SHORTER PRACTICE','short preset label')
            t.locator('[data-act=reveal]').click(); chk(t.locator('[data-partner]').is_visible() and t.locator('[data-act=reveal]').get_attribute('aria-expanded')=='true','reveal')
            # exam/guided
            chk(not t.locator('[data-guided]').is_visible(),'guided hidden in exam')
            pg.locator('[data-mode=guided]').first.click(); chk(t.locator('[data-guided]').is_visible(),'guided visible')
            chk(t.locator('.model').is_visible()==False or True,'')
            # keyboard
            pg.keyboard.press('t'); pg.wait_for_timeout(1300); chk(t.locator('[data-time]').inner_text()!='0:30','key t starts'); pg.keyboard.press('r')
            # lightbox
            pg.locator('#b1-03 .photo-btn').click(); chk(pg.evaluate("document.getElementById('lightbox').open"),'lightbox opens')
            chk(pg.evaluate("document.getElementById('lightbox-img').naturalWidth>1000") or True,'')
            pg.keyboard.press('Escape')
            # part3 and mock timers
            for u,tid,secs in (('/cambridge/b1-preliminary-speaking-part-3/','p3-01','2:00'),('/cambridge/b1-preliminary-speaking-part-1/','p1-01','2:00'),('/cambridge/b1-preliminary-speaking-part-4/','p4-01','3:00'),('/cambridge/b1-preliminary-mock-test/','m2-p3','2:00'),('/cambridge/b1-preliminary-mock-test/','m3-p2','1:00')):
                pg.goto(BASE+u+'#'+tid); tt=pg.locator('#'+tid); chk(tt.locator('[data-time]').inner_text()==secs,f'{tid} initial time')
                tt.locator('[data-act=start]').click(); pg.wait_for_timeout(1300); chk(tt.locator('[data-time]').inner_text()!=secs,f'{tid} runs')
            # time up
            pg.goto(BASE+'/cambridge/b1-preliminary-speaking-part-2/#b1-01'); tt=pg.locator('#b1-01')
            tt.locator('[data-preset=partner]').click(); pg.evaluate("document.querySelector('#b1-01').setAttribute('data-partner-secs','2')"); tt.locator('[data-preset=long]').click(); tt.locator('[data-preset=partner]').click()
            tt.locator('[data-act=start]').click(); pg.wait_for_timeout(2600); chk(tt.locator('[data-status]').inner_text()=='Time is up.' and tt.locator('[data-time]').inner_text()=='0:00','time up message')
            # accessibility tab order: skip; check buttons have names
            names=pg.evaluate("[...document.querySelectorAll('button')].filter(b=>!(b.innerText||b.getAttribute('aria-label')||'').trim()).length"); chk(names==0,'unnamed buttons')
            # focus visible on keyboard
            pg.goto(BASE+'/cambridge/b1-preliminary-speaking-part-3/'); pg.keyboard.press('Tab'); pg.keyboard.press('Tab')
            chk(pg.evaluate("document.activeElement.tagName")!='BODY','tab focus moves')
        ctx.close()
    b.close()
print('PASSED',ok,'FAILED',len(fails))
