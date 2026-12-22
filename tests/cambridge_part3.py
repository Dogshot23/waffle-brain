"""Functional test for the Speaking Part 3 pages (B2 First and C1 Advanced): timers on a fake clock, modes, full screen, student link.
Run: WB_BASE=http://127.0.0.1:8810 python tests/cambridge_part3.py"""
import sys, os
from playwright.sync_api import sync_playwright
B=os.environ.get("WB_BASE","http://127.0.0.1:8810"); fails=0
def chk(n,ok,i=''):
    global fails; print(('PASS ' if ok else 'FAIL ')+n,i); fails+=0 if ok else 1
with sync_playwright() as p:
    b=getattr(p, __import__('os').environ.get('WB_BROWSER','chromium')).launch()
    for lvl,path in (('b2','/cambridge/b2-first-speaking-part-3/'),('c1','/cambridge/c1-advanced-speaking-part-3/')):
      for vw,vh,t in ((1280,720,'d'),(390,844,'m')):
        pg=b.new_page(viewport={'width':vw,'height':vh}); pg.clock.install(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
        pg.goto(B+path); pg.wait_for_selector('#task-select option',state='attached'); n=f'[{lvl} {t}]'
        txt=lambda s:pg.inner_text(s).strip()
        chk(n+' initial 0:15',txt('#time')=='0:15',txt('#time'))
        pg.click('#start-btn'); pg.clock.run_for(1000); chk(n+' reading counts down',txt('#time')=='0:14',txt('#time'))
        chk(n+' label read',txt('#phase-label').lower().startswith('read'))
        pg.click('#pause-btn'); pg.clock.run_for(3000); chk(n+' pause freezes',txt('#time')=='0:14')
        pg.click('#pause-btn'); pg.clock.run_for(14500)
        chk(n+' auto to discuss ~2:00',txt('#phase-label').lower().startswith('discuss') and txt('#time') in('2:00','1:59','1:58'),txt('#time'))
        pg.clock.run_for(120000); chk(n+' auto to decide, decision question shown',txt('#phase-label').lower().startswith('decide') and pg.locator('#decision-q').is_visible())
        chk(n+' decision ~1:00',txt('#time') in ('1:00','0:59','0:58'),txt('#time'))
        pg.clock.run_for(61000); chk(n+' finished',txt('#phase-label').lower().startswith('finished'))
        pg.click('#reset-btn'); chk(n+' reset',txt('#time')=='0:15')
        pg.select_option('#prep-select','20'); chk(n+' reading 20 s option',txt('#time')=='0:20')
        pg.select_option('#prep-select','15')
        pg.click('button[data-mode="guided"]'); chk(n+' guided shows language',pg.locator('#lang li').count()>=12 and pg.locator('#guided').is_visible())
        pg.click('button[data-mode="exam"]'); chk(n+' exam hides guided',not pg.locator('#guided').is_visible())
        # task switch
        pg.select_option('#task-select',index=1); chk(n+' task 2 same level',pg.inner_text('#task-eyebrow').lower().startswith(lvl))
        pg.click('#present-btn'); pg.wait_for_timeout(300)
        bb=pg.evaluate("(()=>{const r=document.querySelector('#stage').getBoundingClientRect();return [r.width,r.height]})()")
        chk(n+' full screen has size',bb[0]>300 and bb[1]>300,bb); chk(n+' timer visible in full screen',pg.locator('#time').is_visible())
        pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        pg.goto(B+path+'?view=student#'+lvl+'-02'); pg.wait_for_selector('#task-select option',state='attached')
        chk(n+' student view hides teacher notes',not pg.locator('[data-teacher]').first.is_visible())
        chk(n+' hash picks task',pg.inner_text('#task-title').strip()!='' and pg.input_value('#task-select').endswith('02'),pg.input_value('#task-select'))
        chk(n+' no errors',not errs,errs[:2]); pg.close()
    b.close()
print('FAILS',fails)
sys.exit(1 if fails else 0)
