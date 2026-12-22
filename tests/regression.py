"""Functional regression/baseline for WaffleBrain (ID-based so it works on old and new DOM).
usage: python tests/regression.py [base_url] [out.json]  (default base: $WB_BASE or http://127.0.0.1:8810)"""
import sys,json,glob,hashlib,re
from playwright.sync_api import sync_playwright
import os
HERE=os.path.dirname(os.path.abspath(__file__));DATA_PATH=os.path.join(HERE,"..","data","waffles.json")
BASE=os.environ.get("WB_BASE","http://127.0.0.1:8810").rstrip("/")
base=(sys.argv[1] if len(sys.argv)>1 else BASE).rstrip('/');out=sys.argv[2] if len(sys.argv)>2 else None
data=json.load(open(DATA_PATH,encoding='utf8'))
COLLS=['general','business','kids','travel','debate','conversation-club','medical','ielts','cambridge','hospitality']
PREM={'medical','ielts','cambridge','hospitality'}
R={'errors':[],'checks':{}}
def chk(k,v):R['checks'][k]=v
def mkctx(b,pro=False,vw=(1440,900)):
    import os
    ctx=b.new_context(viewport={'width':vw[0],'height':vw[1]},permissions=(['clipboard-read','clipboard-write'] if __import__('os').environ.get('WB_BROWSER','chromium')=='chromium' else []),service_workers='block',bypass_csp=bool(os.environ.get('BYPASS_CSP')))
    if pro:ctx.add_init_script("localStorage.setItem('waffle_pro_unlocked','true')")
    return ctx
with sync_playwright() as p:
    b=getattr(p, __import__('os').environ.get('WB_BROWSER','chromium')).launch()
    # ---------- TEACHER: full coverage of every collection x level x category (pro unlocked) ----------
    ctx=mkctx(b,pro=True);pg=ctx.new_page()
    pg.on('console',lambda m:R['errors'].append(('teacher',m.text)) if m.type=='error' else None);pg.on('pageerror',lambda e:R['errors'].append(('teacher-page',str(e))))
    pg.goto(base+'/index.html');pg.wait_for_function("document.querySelector('#prompt-card [id=prompt-text]') && document.getElementById('prompt-text').textContent.length>3")
    cov={};cats={};bad=[]
    for c in COLLS:
        pg.evaluate(f"document.querySelector('li.waffle-option[data-collection={c}]').click()");pg.wait_for_timeout(60)
        for lv in ('A1A2','B1','B2+'):
            pg.evaluate(f"document.querySelector('#level-seg input[value=\"{lv}\"]').click()");pg.wait_for_timeout(40)
            chips=pg.evaluate("[...document.querySelectorAll('#chip-scroll input')].map(i=>i.value)")
            exp_cats=[]
            for w in data:
                if w['collection']==c and w['level']==lv and w['category'] not in exp_cats:exp_cats.append(w['category'])
            cats[f'{c}|{lv}']={'chips':chips,'ok':sorted(c2 for c2 in chips if c2)==sorted(exp_cats)}
            for cat in ['']+exp_cats:
                pg.evaluate("v=>{const i=[...document.querySelectorAll('#chip-scroll input')].find(i=>i.value===v);i.click()}",cat);pg.wait_for_timeout(30)
                pool={w['id'] for w in data if w['collection']==c and w['level']==lv and (not cat or w['category']==cat)}
                seen=pg.evaluate("""n=>{const s=new Set();for(let i=0;i<n;i++){document.getElementById('next-btn').click();const id=document.getElementById('prompt-card').dataset.waffleId;s.add(+id)}return [...s]}""",len(pool)*2+3)
                ok=set(seen)==pool
                if not ok:bad.append((c,lv,cat,len(pool),len(seen)))
                cov[f'{c}|{lv}|{cat}']=[len(pool),len(seen),ok]
    chk('teacher_pool_coverage_all_ok',not bad);chk('teacher_pool_coverage_bad',bad[:5]);chk('teacher_pool_combos',len(cov));chk('teacher_categories_ok',all(v['ok'] for v in cats.values()))
    chk('teacher_total_waffles_reached',len({w['id'] for w in data}))
    ctx.close()
    # ---------- TEACHER: UI behaviours ----------
    ctx=mkctx(b);pg=ctx.new_page()
    pg.on('console',lambda m:R['errors'].append(('teacher2',m.text)) if m.type=='error' else None);pg.on('pageerror',lambda e:R['errors'].append(('teacher2-page',str(e))))
    pg.goto(base+'/index.html');pg.wait_for_function("document.getElementById('prompt-card').dataset.waffleId")
    t0=pg.inner_text('#prompt-text');id0=pg.evaluate("document.getElementById('prompt-card').dataset.waffleId")
    pg.keyboard.press('Space');pg.wait_for_timeout(100);id1=pg.evaluate("document.getElementById('prompt-card').dataset.waffleId")
    chk('kbd_space_next',id0!=id1)
    pg.click('#back-btn');pg.wait_for_timeout(100);chk('back_restores',pg.evaluate("document.getElementById('prompt-card').dataset.waffleId")==id0)
    chk('back_disabled_at_start',pg.evaluate("document.getElementById('back-btn').disabled"))
    pg.click('#next-btn');pg.wait_for_timeout(100);
    pg.click('#copy-btn');pg.wait_for_timeout(200);clip=(lambda: (pg.evaluate("navigator.clipboard.readText()") if __import__('os').environ.get('WB_BROWSER','chromium')=='chromium' else 'clipboard read is not allowed in this test browser (button click ran without error)'))();chk('copy_nonempty',len(clip)>10)
    chk('copy_text_sample',clip[:60])
    chk('language_focus_present',len(pg.inner_text('#constraint-text'))>3)
    # premium locked -> paywall
    pg.evaluate("document.querySelector('li.waffle-option[data-collection=ielts]').click()");pg.wait_for_timeout(200)
    chk('premium_locked_opens_paywall',pg.evaluate("document.getElementById('paywall').open"))
    chk('premium_locked_collection_unchanged',pg.evaluate("document.body.dataset.collection||'general'")=='general')
    chk('paywall_price_text',pg.inner_text('#paywall-cta'))
    pg.keyboard.press('Escape');pg.wait_for_timeout(100);chk('paywall_escape_closes',not pg.evaluate("document.getElementById('paywall').open"))
    # student link
    pg.evaluate("document.querySelector('li.waffle-option[data-collection=kids]').click()");pg.wait_for_timeout(100)
    pg.evaluate("document.querySelector('#level-seg input[value=\"B1\"]').click()");pg.wait_for_timeout(100)
    chk('student_link_kids_B1',pg.evaluate("document.getElementById('student-link').getAttribute('href')"))
    chk('footer_links',pg.evaluate("[...document.querySelectorAll('footer a')].map(a=>a.getAttribute('href'))"))
    # state restore across reload (same tab)
    idr=pg.evaluate("document.getElementById('prompt-card').dataset.waffleId");pg.reload();pg.wait_for_function("document.getElementById('prompt-card').dataset.waffleId")
    chk('reload_restores_waffle',pg.evaluate("document.getElementById('prompt-card').dataset.waffleId")==idr)
    chk('reload_restores_collection',pg.evaluate("document.body.dataset.collection")=='kids')
    chk('storage_keys',sorted(pg.evaluate("Object.keys(localStorage)")))
    # SEO / metadata snapshot
    meta=pg.evaluate("""()=>({title:document.title,canon:document.querySelector('link[rel=canonical]')?.href,desc:document.querySelector('meta[name=description]')?.content,og:[...document.querySelectorAll('meta[property^=og]')].map(m=>m.content),tw:[...document.querySelectorAll('meta[name^=twitter]')].map(m=>m.content),ld:[...document.querySelectorAll('script[type="application/ld+json"]')].map(s=>s.textContent.length),csp:document.querySelector('meta[http-equiv=Content-Security-Policy]')?.content?.length>0,lang:document.documentElement.lang,manifest:document.querySelector('link[rel=manifest]')?.href,gtag:[...document.scripts].some(s=>/googletagmanager/.test(s.src)),analytics:[...document.scripts].some(s=>/analytics\\.js/.test(s.src))})""")
    chk('seo_teacher',meta)
    ctx.close()
    # ---------- STUDENT ----------
    ctx=mkctx(b);pg=ctx.new_page()
    pg.on('console',lambda m:R['errors'].append(('student',m.text)) if m.type=='error' else None);pg.on('pageerror',lambda e:R['errors'].append(('student-page',str(e))))
    sbad=[];scov={}
    def sdata(c,lv,cat):
        return [w for w in data if w['collection']==c and w['level']==lv and (not cat or w['category']==cat)]
    for c in COLLS:
        if c=='general':
            pg.goto(base+'/student.html');pg.wait_for_timeout(300)
            seen=pg.evaluate("""()=>{const s=new Set();for(let i=0;i<260;i++){document.getElementById('next-btn').click();s.add(document.getElementById('waffle-text').textContent)}return [...s]}""")
            scov['general|mixed']=len(seen);continue
        for lv in ('A1A2','B1','B2+'):
            cats_=[]
            for w in data:
                if w['collection']==c and w['level']==lv and w['category'] not in cats_:cats_.append(w['category'])
            for cat in ['']+cats_:
                q=f"?collection={c}&level={lv.replace('+','%2B')}"+(f"&category={cat.replace(' ','+').replace('&','%26')}" if cat else '')
                pg.goto(base+'/student.html'+q);pg.wait_for_function("document.getElementById('waffle-text').textContent.length>3 && !/Loading/.test(document.getElementById('waffle-text').textContent)")
                exp={w['student']['prompt'] for w in sdata(c,lv,cat)}
                seen=set(pg.evaluate("""n=>{const s=[];for(let i=0;i<n;i++){document.getElementById('next-btn').click();s.push(document.getElementById('waffle-text').textContent)}return s}""",len(exp)*5+10))
                ok=seen<=exp and len(seen)>=min(len(exp),max(1,int(len(exp)*.9)))
                if not ok:sbad.append((c,lv,cat,len(exp),len(seen)))
                scov[f'{c}|{lv}|{cat}']=[len(exp),len(seen)]
    chk('student_pool_ok',not sbad);chk('student_pool_bad',sbad[:5]);chk('student_combos',len(scov))
    # student UI
    pg.goto(base+'/student.html?collection=ielts&level=B1');pg.wait_for_function("document.getElementById('waffle-text').textContent.length>3")
    chk('student_premium_not_locked',pg.evaluate("!document.getElementById('paywall')")) 
    chk('student_goal_starters',[pg.evaluate("getComputedStyle(document.getElementById('goal-section')).display!=='none'"),pg.evaluate("document.querySelectorAll('#starters-list li').length")])
    pg.keyboard.press('Space');pg.wait_for_timeout(80)
    chk('student_back_enabled_after_next',pg.evaluate("!document.getElementById('back-btn').disabled"))
    chk('student_teacher_link',pg.evaluate("document.getElementById('teacher-link').getAttribute('href')"))
    chk('student_url_roundtrip',pg.evaluate("location.search"))
    # General (plain link): NEW behaviour = full 520-record General with Level + Topic controls; the old 30 are the 'Classic Waffles' topic
    pg.goto(base+'/student.html');pg.wait_for_function("document.getElementById('waffle-text').textContent.length>3");pg.wait_for_timeout(200)
    gen_prompts={w['student']['prompt'] for w in data if w['collection']=='general'}
    chk('student_general_has_level_topic_controls',pg.evaluate("!document.getElementById('level-seg').closest('[hidden]') && !document.getElementById('chip-scroll').closest('[hidden]') && document.querySelectorAll('#level-seg input').length==3"))
    chk('student_general_no_mixed_note_by_default',pg.evaluate("document.getElementById('mixed-note').hidden"))
    chk('student_general_shows_general_record',pg.evaluate("document.getElementById('waffle-text').textContent.trim()") in gen_prompts)
    chk('student_general_classic_chip_present',pg.evaluate("[...document.querySelectorAll('#chip-scroll input')].map(i=>i.value).includes('Classic Waffles')"))
    chk('student_general_topics_match_data',sorted(pg.evaluate("[...document.querySelectorAll('#chip-scroll input')].map(i=>i.value).filter(v=>v&&v!=='Classic Waffles')"))==sorted({w['category'] for w in data if w['collection']=='general' and w['level']==pg.evaluate("document.querySelector('#level-seg input:checked').value")}))
    chk('student_general_goal_and_3_starters',pg.evaluate("document.getElementById('goal-text').textContent.trim().length>3 && document.querySelectorAll('#starters-list li').length==3"))
    pg.evaluate("document.querySelector('#chip-scroll input[value=\"Classic Waffles\"]').click()");pg.wait_for_timeout(250)
    chk('student_general_classic_shows_note_and_url',pg.evaluate("!document.getElementById('mixed-note').hidden && location.search.includes('Classic')"))
    pg.goto(base+'/student.html?waffle=5');pg.wait_for_timeout(400);chk('student_legacy_waffle_link_is_classic',pg.evaluate("!document.getElementById('mixed-note').hidden && document.getElementById('waffle-text').textContent.length>3"))
    chk('seo_student',pg.evaluate("({title:document.title,canon:document.querySelector('link[rel=canonical]')?.href,desc:document.querySelector('meta[name=description]')?.content})"))
    ctx.close()
    # ---------- PREMIUM PURCHASE FLOW (mocked; no real Stripe) ----------
    ctx=mkctx(b);pg=ctx.new_page();calls=[];mode={'url':'https://evil.example.com/pay'}
    def create(route):calls.append('create');route.fulfill(status=200,content_type='application/json',body=json.dumps({'url':mode['url']}))
    ctx.route('**/.netlify/functions/create-checkout',create)
    ctx.route('https://checkout.stripe.com/**',lambda r:r.fulfill(status=200,content_type='text/html',body='<h1>mock stripe</h1>'))
    ctx.route('**/.netlify/functions/verify-checkout*',lambda r:(calls.append('verify:'+r.request.url.split('?')[-1][:20]),r.fulfill(status=200,content_type='application/json',body=json.dumps({'paid':'cs_good' in r.request.url})))[1])
    pg.goto(base+'/index.html');pg.wait_for_function("document.getElementById('prompt-card').dataset.waffleId")
    pg.evaluate("document.querySelector('li.waffle-option[data-collection=medical]').click()");pg.wait_for_timeout(150)
    pg.click('#paywall-cta');pg.wait_for_timeout(700)
    chk('checkout_refuses_non_stripe_url','evil.example' not in pg.url and pg.url.startswith(base))
    mode['url']='https://checkout.stripe.com/c/pay/mock'
    pg.click('#paywall-cta');pg.wait_for_timeout(900)
    chk('checkout_calls_create',calls[:2]==['create','create']);chk('checkout_redirects_to_stripe','checkout.stripe.com' in pg.url)
    pg.goto(base+'/index.html?session_id=cs_bad');pg.wait_for_timeout(900)
    chk('failed_verify_stays_locked',pg.evaluate("localStorage.getItem('waffle_pro_unlocked')")is None)
    pg.goto(base+'/index.html?session_id=cs_good');pg.wait_for_timeout(1200)
    chk('paid_verify_unlocks',pg.evaluate("localStorage.getItem('waffle_pro_unlocked')")=='true')
    pg.evaluate("document.querySelector('li.waffle-option[data-collection=medical]').click()");pg.wait_for_timeout(200)
    chk('unlocked_premium_selectable',pg.evaluate("document.body.dataset.collection")=='medical')
    pg.goto(base+'/index.html?pro=true');pg.evaluate("localStorage.removeItem('waffle_pro_unlocked')");pg.reload();pg.wait_for_timeout(400)
    chk('dev_pro_toggle_off',pg.evaluate("localStorage.getItem('waffle_pro_unlocked')")is None)
    chk('verify_calls',calls)
    ctx.close()
    # ---------- URLs ----------
    ctx=mkctx(b);pg=ctx.new_page()
    for u in ['/','/index.html','/student.html','/student','/robots.txt','/sitemap.xml','/manifest.json','/data/waffles.json','/sw.js','/images/og-image.png','/wafflebrain-kids/']:
        try:
            r=pg.request.get(base+u);R['checks']['url '+u]=r.status
        except Exception as e:R['checks']['url '+u]='ERR'
    ctx.close();b.close()
chk('total_console_errors',len(R['errors']))
if out:json.dump(R,open(out,'w'),indent=1,default=str)
print('checks:',len(R['checks']),'console errors:',len(R['errors']))
for k,v in R['checks'].items():
    if isinstance(v,bool) and not v:print('FAIL',k)
sys.exit(1 if (R['errors'] or any(isinstance(v,bool) and not v for v in R['checks'].values())) else 0)
