import glob,json,sys
from playwright.sync_api import sync_playwright
import os
HERE=os.path.dirname(os.path.abspath(__file__));DATA_PATH=os.path.join(HERE,"..","data","waffles.json")
BASE=os.environ.get("WB_BASE","http://127.0.0.1:8810").rstrip("/")
B=BASE+'/'
VPS=[(1920,1080),(1440,900),(1280,720),(1024,768),(768,1024),(480,800),(400,800),(360,740),(320,640)]
COLS=['general','business','kids','travel','debate','conversation-club','medical','ielts','cambridge','hospitality']
CHECK="""()=>{const out=[];const vw=innerWidth;
 if(document.documentElement.scrollWidth>vw+1)out.push('hscroll '+document.documentElement.scrollWidth);
 const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!='hidden'};
 for(const sel of ['#prompt-card','#next-btn','#back-btn','#level-seg','#theme-toggle','.version-nav','#waffle-text','#prompt-text','#constraint-text','#goal-text','#starters-list']){const e=document.querySelector(sel);if(!e||!vis(e))continue;const r=e.getBoundingClientRect();if(r.left<-1||r.right>vw+1)out.push(sel+' off-x '+Math.round(r.left)+'..'+Math.round(r.right));}
 for(const e of document.querySelectorAll('#prompt-card, #prompt-card *, .btn-wrap button')){if(!vis(e))continue;const cs=getComputedStyle(e);if(e.scrollWidth>e.clientWidth+2&&cs.overflowX=='visible'&&e.children.length==0&&e.clientWidth>0&&!['A','svg'].includes(e.tagName))out.push('clip '+(e.id||e.className||e.tagName));}
 for(const e of document.querySelectorAll('#prompt-card,.work,#app,body')){const cs=getComputedStyle(e);if((cs.overflowY=='auto'||cs.overflowY=='scroll')&&e.scrollHeight>e.clientHeight+1&&e!=document.body)out.push('inner-scroll '+(e.id||e.className));}
 const f=['#prompt-text','#waffle-text'].map(s=>document.querySelector(s)).find(e=>e&&vis(e));if(f){const fs=parseFloat(getComputedStyle(f).fontSize);out.push('~fs'+Math.round(fs));}
 const n=document.querySelector('#next-btn').getBoundingClientRect();out.push('~nextBottom'+Math.round(n.bottom)+'/'+innerHeight);
 const sm=[...document.querySelectorAll('#prompt-card *, .btn-wrap *, header *')].filter(e=>vis(e)&&e.children.length==0&&e.textContent.trim()).map(e=>parseFloat(getComputedStyle(e).fontSize)).filter(x=>x<10.4);if(sm.length)out.push('tiny-font '+Math.min(...sm));
 return out}"""
res=[];issues=0
with sync_playwright() as p:
    b=getattr(p, __import__('os').environ.get('WB_BROWSER','chromium')).launch()
    for (w,h) in VPS:
      for theme in ['dark','light']:
        ctx=b.new_context(viewport={'width':w,'height':h},service_workers='block');ctx.add_init_script(f"localStorage.setItem('wb_theme','{theme}');localStorage.setItem('wb_intro_dismissed','1')")
        pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
        for page in ['index','student']:
          for col in (COLS if theme=='dark' else ['general','kids']):
            for lvl in ['A1A2','B2+']:
              pg.goto(f"{B}{page}.html?collection={col}&level={lvl}");pg.wait_for_timeout(250)
              if col in('medical','ielts','cambridge','hospitality') and page=='index': continue
              for i in range(6 if lvl=='B2+' else 3):
                r=pg.evaluate(CHECK);bad=[x for x in r if not x.startswith('~')]
                fs=[x for x in r if x.startswith('~fs')]
                if bad: issues+=1;res.append((w,h,theme,page,col,lvl,bad[:3]))
                pg.keyboard.press('Space');pg.wait_for_timeout(60)
        if errs: res.append((w,h,theme,'console',errs[:2]));issues+=1
        ctx.close()
    b.close()
print('issues',issues)
seen=set()
for r in res:
    k=(r[0],r[1],r[2],r[3],str(r[-1]))
    if k in seen: continue
    seen.add(k);print(r)
