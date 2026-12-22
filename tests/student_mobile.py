import glob,json,sys
from playwright.sync_api import sync_playwright
import os
HERE=os.path.dirname(os.path.abspath(__file__));DATA_PATH=os.path.join(HERE,"..","data","waffles.json")
BASE=os.environ.get("WB_BASE","http://127.0.0.1:8810").rstrip("/")
d=json.load(open(DATA_PATH,encoding='utf8'))
long=sorted(d,key=lambda x:-len(x['student']['prompt']))[:6]
res=[]
with sync_playwright() as p:
    b=getattr(p, __import__('os').environ.get('WB_BROWSER','chromium')).launch()
    for vw in (320,360,480,430):
        ctx=b.new_context(viewport={'width':vw,'height':740},service_workers='block');pg=ctx.new_page()
        errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto(BASE+'/student.html?collection=general&level=B2%2B');pg.wait_for_timeout(800)
        for x in long:
            pg.evaluate("""(s)=>{const set=(sel,t)=>{const e=document.querySelector(sel);if(e)e.textContent=t};
              set('#waffle-text',s.prompt);set('#prompt-text',s.prompt);set('#goal-text',s.goal||'Find out what your teacher thinks about this long idea.');}""",{'prompt':x['student']['prompt'],'goal':x['student'].get('goal')})
            r=pg.evaluate("()=>({sw:document.documentElement.scrollWidth,iw:innerWidth,ids:[...document.querySelectorAll('[id]')].filter(e=>['waffle-text','prompt-text','goal-text'].includes(e.id)).map(e=>e.id+':'+Math.round(e.getBoundingClientRect().right))})")
            res.append((vw,x['id'],r['sw']<=r['iw']+1,r['ids']))
        res.append((vw,'pageerrors',errs))
    b.close()
bad=[r for r in res if r[2] is False]
print('checks',len(res),'overflows',len(bad));print(bad[:5]);print(res[:3])
