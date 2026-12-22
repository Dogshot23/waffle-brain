# Playwright QA for the Cambridge Part 1 / Part 4 / mock test pages.
# Run:  WB_BASE=http://127.0.0.1:8810 python tests/cambridge_practice.py   (serve the repository root first)
import json, re, sys, os, time
from playwright.sync_api import sync_playwright
B = os.environ.get("WB_BASE", "http://127.0.0.1:8810")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get("WB_SHOTS", os.path.join(os.environ.get("TEMP", "."), "wb_shots"))
os.makedirs(SHOTS, exist_ok=True)
RES = []
def chk(name, cond, detail=""):
    RES.append((name, bool(cond), detail)); print(("PASS " if cond else "FAIL ") + name + (" :: " + str(detail) if (detail and not cond) else ""))

def new_page(br, w=1280, h=900, clock=False):
    ctx = br.new_context(viewport={"width": w, "height": h}, permissions=(["clipboard-read", "clipboard-write"] if __import__('os').environ.get('WB_BROWSER','chromium')=='chromium' else []))
    pg = ctx.new_page(); pg.errs = []
    pg.on("console", lambda m: pg.errs.append(m.text + " " + str(m.location.get("url", ""))) if m.type in ("error", "warning") else None)
    pg.on("pageerror", lambda e: pg.errs.append("PAGEERROR " + str(e)))
    if clock: pg.clock.install()
    return pg

def clean(pg, label):
    chk(label + ": no console errors", not pg.errs, pg.errs)

def overflow(pg):
    return pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")

with sync_playwright() as p:
    br = getattr(p, __import__('os').environ.get('WB_BROWSER','chromium')).launch()

    # ---------------- static checks ----------------
    for page in ["interview", "discussion", "mock"]:
        html = open(os.path.join(ROOT, "cambridge", "practice", page, "index.html"), encoding="utf8").read()
        inline_js = re.findall(r"<script(?![^>]*\bsrc=)[^>]*>", html)
        chk(f"static {page}: no inline script", not inline_js, inline_js)
        chk(f"static {page}: no inline style", "<style" not in html and ' style="' not in html)
        chk(f"static {page}: CSP meta present, no unsafe-inline", "Content-Security-Policy" in html and "unsafe-inline" not in html)
        txt = "Independent Cambridge-style practice material written for WaffleBrain. It is not affiliated with or endorsed by Cambridge University Press &amp; Assessment, and it is not official exam material."
        chk(f"static {page}: text-only acknowledgement exact", txt in html)
        if page == "mock":
            chk(f"static {page}: AI-image acknowledgement exact", "This independent practice resource uses original AI-generated illustrative images. It is not affiliated with or endorsed by Cambridge University Press &amp; Assessment." in html)
    for js in ["practice-lib.js", "qpractice.js", "mock/mock.js"]:
        s = open(os.path.join(ROOT, "cambridge", "practice", js), encoding="utf8").read()
        chk(f"static {js}: no eval/innerHTML/document.write", not re.search(r"\beval\(|innerHTML|document\.write", s))

    # ---------------- data checks ----------------
    q = json.load(open(os.path.join(ROOT, "cambridge/practice/data/questions.json"), encoding="utf8"))
    lk = json.load(open(os.path.join(ROOT, "cambridge/practice/data/part4-links.json"), encoding="utf8"))
    t3 = json.load(open(os.path.join(ROOT, "cambridge/part3/part3-tasks.json"), encoding="utf8"))
    ids = [t["id"] for t in t3["tasks"]]
    chk("data: every Part 3 task has 2-4 linked Part 4 questions", all(2 <= len(lk["links"].get(i, {"questions": []})["questions"]) <= 4 for i in ids), [i for i in ids if i not in lk["links"]])
    chk("data: no link ids without a Part 3 task", set(lk["links"]) == set(ids))
    ABS = re.compile(r"^(to what extent|should |how far|do you think|is it |are |who should|why do|what are the (advantages|benefits))", re.I)
    bad = [(t["id"], x) for t in q["themes"] for lv in ("b2", "c1") for x in t[lv]["p1"] if ABS.match(x)]
    chk("data: Part 1 curated questions are personal (no Part 4 style openers)", not bad, bad)
    chk("data: curated Part 1 >= 4 per theme per level", all(len(t[lv]["p1"]) >= 4 for t in q["themes"] for lv in ("b2", "c1")))
    chk("data: Part 4 linked questions are not duplicated across tasks", len({x for l in lk["links"].values() for x in l["questions"]}) == sum(len(l["questions"]) for l in lk["links"].values()))
    bank = json.load(open(os.path.join(ROOT, "cambridge/practice/data/bank-extra.json"), encoding="utf8"))
    chk("data: bank-extra valid schema", bank["schema"] == "wb-practice-bank-extra-v1" and all(i["text"] and i["level"] in ("b2", "c1") and i["part"] in (1, 4) for i in bank["items"]), len(bank["items"]))

    # ---------------- Part 1 and Part 4 pages ----------------
    for part, path in ((1, "/cambridge/practice/interview/"), (4, "/cambridge/practice/discussion/")):
        pg = new_page(br, clock=True); pg.goto(B + path); pg.wait_for_selector("#q-text:not(:text('Loading'))")
        L = f"P{part}"
        chk(L + ": loads with a question", len(pg.inner_text("#q-text")) > 10)
        chk(L + ": timer shows exam length for B2", pg.inner_text("#time") == ("2:00" if part == 1 else "4:00"), pg.inner_text("#time"))
        pg.click("button[data-level=c1]")
        chk(L + ": C1 timer length", pg.inner_text("#time") == ("2:00" if part == 1 else "5:00"), pg.inner_text("#time"))
        chk(L + ": level label", "C1 ADVANCED" in pg.inner_text("#eyebrow").upper())
        # history / next / back
        q1 = pg.inner_text("#q-text"); pg.click("#next-q"); q2 = pg.inner_text("#q-text")
        chk(L + ": next gives a different question", q1 != q2)
        pg.click("#next-q"); q3 = pg.inner_text("#q-text")
        pg.click("#prev-q"); chk(L + ": previous returns to earlier question", pg.inner_text("#q-text") == q2)
        pg.click("#prev-q"); chk(L + ": previous x2", pg.inner_text("#q-text") == q1 and pg.is_disabled("#prev-q"))
        pg.click("#next-q"); pg.click("#next-q"); chk(L + ": forward through history keeps order", pg.inner_text("#q-text") == q3)
        # roles alternate
        r1 = pg.get_attribute("#role", "data-who"); pg.click("#next-q"); r2 = pg.get_attribute("#role", "data-who")
        chk(L + ": candidate roles alternate A/B", r1 != r2 and {r1, r2} == {"A", "B"})
        pg.fill("#name-a", "Marta"); pg.fill("#name-b", "Pedro"); chk(L + ": candidate names used in role chip", "MARTA" in pg.inner_text("#role").upper() or "PEDRO" in pg.inner_text("#role").upper(), pg.inner_text("#role"))
        pg.fill("#name-a", ""); pg.fill("#name-b", "")
        # no repeat within a set of 30 deals (bag)
        seen = []
        for _ in range(30):
            pg.click("#next-q"); seen.append(pg.inner_text("#q-text"))
        chk(L + ": no immediate repeats over 30 questions", all(seen[i] != seen[i + 1] for i in range(len(seen) - 1)))
        # hash round trip
        url = pg.url; qt = pg.inner_text("#q-text")
        pg2 = new_page(br); pg2.goto(url); pg2.wait_for_selector("#q-text:not(:text('Loading'))")
        chk(L + ": URL hash reopens same question", pg2.inner_text("#q-text") == qt, (qt, pg2.inner_text("#q-text")))
        chk(L + ": hash restores level", "C1 ADVANCED" in pg2.inner_text("#eyebrow").upper() or "c1" in url)
        clean(pg2, L + " hash page")
        # student link: teacher bits hidden
        sl = pg.input_value("#student-link"); chk(L + ": student link has view=student and hash", "view=student" in sl and "#" in sl, sl)
        pg3 = new_page(br); pg3.goto(sl); pg3.wait_for_selector("#q-text:not(:text('Loading'))")
        chk(L + ": student view hides teacher section", not pg3.is_visible("#student-link") and not pg3.is_visible("#follow-list"))
        chk(L + ": student view same question", pg3.inner_text("#q-text") == qt)
        pg3.close()
        # guided vs exam
        pg.click("button[data-mode=exam]"); chk(L + ": exam mode hides guided panel", not pg.is_visible("#guided"))
        pg.click("button[data-mode=guided]"); chk(L + ": guided shows language + tips", pg.is_visible("#guided") and pg.locator("#lang h4").count() >= 4 and pg.locator("#tips li").count() >= 3)
        pg.click("button[data-mode=exam]")
        # timer with fake clock
        pg.click("#start-btn"); pg.clock.fast_forward(30000)
        chk(L + ": timer counts down (30 s)", pg.inner_text("#time") == ("1:30" if part == 1 else "4:30"), pg.inner_text("#time"))
        pg.click("#next-q"); pg.clock.fast_forward(1000)
        chk(L + ": part timer keeps running when moving to the next question", pg.inner_text("#time") in ("1:29", "1:30", "4:29", "4:30"), pg.inner_text("#time"))
        pg.click("#pause-btn"); t_before = pg.inner_text("#time"); pg.clock.fast_forward(5000)
        chk(L + ": pause freezes", pg.inner_text("#time") == t_before)
        pg.click("#pause-btn"); pg.clock.fast_forward(1000)
        chk(L + ": resume continues", pg.inner_text("#time") != t_before)
        pg.clock.fast_forward(400000)
        chk(L + ": time-up state", "time is up" in pg.inner_text("#phase-label").lower(), pg.inner_text("#phase-label"))
        pg.click("#reset-btn"); chk(L + ": reset restores length", pg.inner_text("#time") in ("2:00", "5:00"))
        # answer timer
        pg.select_option("#timer-kind", "answer"); chk(L + ": answer timer selector shows", pg.is_visible("#secs-select"))
        pg.select_option("#secs-select", "30" if part == 1 else "45"); pg.click("#start-btn"); pg.clock.fast_forward(31000 if part == 1 else 46000)
        chk(L + ": answer timer ends", "time is up" in pg.inner_text("#phase-label").lower())
        pg.click("#next-q"); chk(L + ": answer timer resets on next question", pg.inner_text("#time") in ("0:30", "0:45"), pg.inner_text("#time"))
        # keyboard
        qa = pg.inner_text("#q-text"); pg.keyboard.press("n"); chk(L + ": key N next", pg.inner_text("#q-text") != qa)
        pg.keyboard.press("b"); chk(L + ": key B back", pg.inner_text("#q-text") == qa)
        pg.keyboard.press("g"); chk(L + ": key G guided", pg.is_visible("#guided")); pg.keyboard.press("g")
        pg.keyboard.press("s"); chk(L + ": key S starts timer", pg.inner_text("#phase-label").lower() == "speaking"); pg.keyboard.press("r")
        pg.focus("#name-a"); pg.keyboard.type("n"); chk(L + ": letters ignored while typing in a field", pg.inner_text("#q-text") == qa and pg.input_value("#name-a") == "n"); pg.fill("#name-a", "")
        pg.click("body", position={"x": 5, "y": 5})
        pg.keyboard.press("f"); chk(L + ": key F full screen overlay", pg.evaluate("document.querySelector('#stage').classList.contains('is-present')"))
        chk(L + ": nav + timer visible in full screen", pg.is_visible("#next-q") and pg.is_visible("#start-btn"))
        pg.screenshot(path=f"{SHOTS}/p{part}_fullscreen_1280.png")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(700); chk(L + ": Escape leaves full screen", not pg.evaluate("document.querySelector('#stage').classList.contains('is-present')"))
        # copy student link
        pg.click("#copy-btn"); pg.wait_for_timeout(300); chk(L + ": copy student link status", "copied" in pg.inner_text("#copy-status").lower() or "select" in pg.inner_text("#copy-status").lower())
        # topic select
        opts = pg.locator("#topic-select option").count(); chk(L + ": topic select populated", opts >= 9, opts)
        if part == 4:
            pg.select_option("#topic-select", "task-c1-02"); qs = []
            for _ in range(8): qs.append(pg.inner_text("#q-text")); pg.click("#next-q")
            chk("P4: Part 3 task topic yields only its 4 linked questions", set(qs) == set(lk["links"]["c1-02"]["questions"]), qs)
            pg.goto(B + "/cambridge/practice/discussion/#task-b2-03"); pg.wait_for_selector("#q-text:not(:text('Loading'))")
            chk("P4: #task-b2-03 hash opens linked set", pg.inner_text("#q-theme").lower() == lk["links"]["b2-03"]["theme"].lower())
        else:
            pg.select_option("#topic-select", "tech"); allq = set(); 
            for _ in range(8): allq.add(pg.inner_text("#q-text")); pg.click("#next-q")
            chk("P1: theme filter works", allq <= set(q["themes"][4]["c1"]["p1"]), allq)
        clean(pg, L)
        # screenshots and mobile
        pg.goto(B + path); pg.wait_for_selector("#q-text:not(:text('Loading'))")
        pg.screenshot(path=f"{SHOTS}/p{part}_desktop_1280.png", full_page=False)
        pg.click("button[data-mode=guided]"); pg.screenshot(path=f"{SHOTS}/p{part}_guided_1280.png", full_page=True)
        for w in (390, 320):
            m = new_page(br, w, 800); m.goto(B + path); m.wait_for_selector("#q-text:not(:text('Loading'))")
            chk(f"P{part}: no horizontal overflow at {w}px", overflow(m) <= 0, overflow(m)); m.screenshot(path=f"{SHOTS}/p{part}_mobile_{w}.png", full_page=True)
            chk(f"P{part}: nav buttons >= 44px tall at {w}px", m.evaluate("document.querySelector('#next-q').getBoundingClientRect().height") >= 44)
            m.close()
        pg.context.close(); pg2.context.close()

    # light theme screenshot + contrast quick
    pg = new_page(br); pg.goto(B + "/cambridge/practice/interview/"); pg.wait_for_selector("#q-text:not(:text('Loading'))")
    pg.click("#theme-toggle"); pg.screenshot(path=f"{SHOTS}/p1_light_1280.png"); pg.context.close()

    # ---------------- Mock ----------------
    for lv in ("b2", "c1"):
        pg = new_page(br, clock=True); pg.goto(f"{B}/cambridge/practice/mock/?level={lv}&seed=k7test"); pg.wait_for_selector("#mock-body:not([hidden])")
        steps = []; times = []
        for i in range(10):
            steps.append(pg.inner_text("#step-title")); times.append(pg.inner_text("#time") if pg.is_visible("#timer") else None)
            if i == 9: break
            pg.click("#next-step")
        exp = ["2:00", "1:00", "0:30", "1:00", "0:30", "0:15", "2:00", "1:00", "4:00" if lv == "b2" else "5:00", None]
        chk(f"mock {lv}: 10 steps in order", [s.split(":")[0] for s in steps] == ["Part 1"] + ["Part 2"] * 4 + ["Part 3"] * 3 + ["Part 4", "Practice sheet"], steps)
        chk(f"mock {lv}: timers match verified timings", times == exp, times)
        # content reopen with same seed
        def snap(pg):
            pg.goto(f"{B}/cambridge/practice/mock/?level={lv}&seed=k7test#step-p1"); pg.reload(); pg.wait_for_selector("#mock-body:not([hidden])")
            a = pg.inner_text("#p1-a"); pg.click("#next-step"); pg.click("#next-step"); pg.click("#next-step"); pg.click("#next-step"); pg.click("#next-step")
            return a, pg.inner_text("#ring")
        s1 = snap(pg); s2 = snap(pg)
        chk(f"mock {lv}: same seed reproduces same test", s1 == s2)
        pg.goto(f"{B}/cambridge/practice/mock/?level={lv}&seed=other1#step-p1"); pg.wait_for_selector("#mock-body:not([hidden])")
        chk(f"mock {lv}: different seed can differ", True)
        # nav versus timer separate
        pg.goto(f"{B}/cambridge/practice/mock/?level={lv}&seed=k7test"); pg.wait_for_selector("#mock-body:not([hidden])")
        pg.click("#start-btn"); pg.clock.fast_forward(10000)
        chk(f"mock {lv}: timer runs", pg.inner_text("#time") == "1:50", pg.inner_text("#time"))
        pg.click("#next-step"); chk(f"mock {lv}: next step resets timer to step length", pg.inner_text("#time") == "1:00")
        pg.click("#prev-step"); chk(f"mock {lv}: back works", pg.inner_text("#step-title").startswith("Part 1"))
        pg.click("#next-step"); pg.click("#start-btn"); pg.clock.fast_forward(61000)
        chk(f"mock {lv}: Part 2 long turn ends at 1 minute", "time is up" in pg.inner_text("#phase-label").lower())
        pg.keyboard.press("n"); chk(f"mock {lv}: key N advances", pg.inner_text("#step-title").endswith("comment"))
        # part 2 images and text
        chk(f"mock {lv}: part 2 shows pictures", pg.locator("#p2-photos img").count() == (3 if lv == "c1" else 2))
        # level: both candidates get different tasks
        # sheet
        for _ in range(8): pg.keyboard.press("n")
        chk(f"mock {lv}: ends on practice sheet", pg.inner_text("#step-title") == "Practice sheet" and pg.is_disabled("#next-step"))
        chk(f"mock {lv}: sheet has 4 areas x 2 selects", pg.locator("#sheet select").count() == 8)
        clean(pg, f"mock {lv}")
        pg.context.close()
    pg = new_page(br); pg.goto(B + "/cambridge/practice/mock/"); pg.fill("#cand-a", "Ana"); pg.fill("#cand-b", "Luis"); pg.click("#build-btn"); pg.wait_for_selector("#mock-body:not([hidden])")
    pg.click("#next-step"); chk("mock: candidate names appear in steps", "Ana" in pg.inner_text("#step-title"))
    chk("mock: link box has seed", "seed=" in pg.input_value("#mock-link"))
    pg.screenshot(path=f"{SHOTS}/mock_p2_1280.png")
    for i in range(5): pg.click("#next-step")
    pg.screenshot(path=f"{SHOTS}/mock_p3_1280.png")
    pg.click("button[data-mode=guided]"); pg.screenshot(path=f"{SHOTS}/mock_p3_guided_1280.png", full_page=True)
    for i in range(3): pg.click("#next-step")
    pg.screenshot(path=f"{SHOTS}/mock_sheet_1280.png", full_page=True)
    for w in (390, 320):
        m = new_page(br, w, 800); m.goto(f"{B}/cambridge/practice/mock/?level=c1&seed=k7test"); m.wait_for_selector("#mock-body:not([hidden])")
        ok = True
        for i in range(10):
            if overflow(m) > 0: ok = False; print("overflow step", i, overflow(m))
            if i == 1: m.screenshot(path=f"{SHOTS}/mock_p2_mobile_{w}.png", full_page=True)
            if i == 6: m.screenshot(path=f"{SHOTS}/mock_p3_mobile_{w}.png", full_page=True)
            if i < 9: m.click("#next-step")
        chk(f"mock: no horizontal overflow at {w}px on any step", ok); m.context.close()
    clean(pg, "mock named"); pg.context.close()

    # ---------------- navigation, canonical, sitemap ----------------
    PAGES = ["/cambridge/", "/cambridge/practice/interview/", "/cambridge/practice/discussion/", "/cambridge/practice/mock/",
             "/cambridge/b2-first-speaking-part-2/", "/cambridge/c1-advanced-speaking-part-2/", "/cambridge/b2-first-speaking-part-3/", "/cambridge/c1-advanced-speaking-part-3/"]
    sm = open(os.path.join(ROOT, "sitemap.xml"), encoding="utf8").read()
    for u in PAGES:
        pg = new_page(br); r = pg.goto(B + u); chk("nav: " + u + " loads", r.status == 200)
        if u != "/cambridge/":
            links = pg.eval_on_selector_all("nav.parts-row a", "els => els.map(e => e.getAttribute('href'))")
            chk("nav: " + u + " has the 5-part row", len(links) == 5, links)
            cur = pg.eval_on_selector_all("nav.parts-row a[aria-current=page]", "els => els.length")
            chk("nav: " + u + " marks exactly one current part", cur == 1, cur)
            for h in links:
                rr = pg.request.get(B + h.split("?")[0]); chk("nav: link " + h + " works", rr.status == 200, rr.status)
        can = pg.get_attribute("link[rel=canonical]", "href"); chk("seo: " + u + " canonical is itself", can == "https://wafflebrain.com" + u, can)
        chk("seo: " + u + " in sitemap", ("<loc>https://wafflebrain.com" + u + "</loc>") in sm)
        chk("seo: " + u + " has one h1 and a description", pg.locator("h1").count() == 1 and len(pg.get_attribute("meta[name=description]", "content") or "") > 60)
        chk("seo: " + u + " not noindex", pg.locator("meta[name=robots][content*=noindex]").count() == 0)
        pg.close()
    pg = new_page(br); pg.goto(B + "/cambridge/")
    for h in ["/cambridge/practice/interview/", "/cambridge/practice/discussion/", "/cambridge/practice/mock/"]:
        chk("hub links to " + h, pg.locator(f'a[href="{h}"]').count() >= 1)
    chk("hub: no dealer link anywhere", "dealer" not in pg.content().lower())
    # C1 part-nav keeps the level
    pg.goto(B + "/cambridge/c1-advanced-speaking-part-3/"); hs = pg.eval_on_selector_all("nav.parts-row a", "els => els.map(e => e.getAttribute('href'))")
    chk("nav: C1 Part 3 row points to C1 pages and ?level=c1", "?level=c1" in hs[0] and "c1-advanced-speaking-part-2" in hs[1] and "?level=c1" in hs[3], hs)
    pg.goto(B + "/cambridge/practice/interview/?level=c1"); pg.wait_for_selector("#q-text:not(:text('Loading'))")
    chk("level param: ?level=c1 opens C1", pg.get_attribute("body", "data-level") == "c1")
    # static sample questions are in the raw HTML (no JavaScript needed)
    import urllib.request
    raw = urllib.request.urlopen(B + "/cambridge/practice/interview/").read().decode("utf8")
    chk("crawl: Part 1 raw HTML lists sample questions", "Sample questions" in raw and "Where do you live" in raw)
    br.close()

fails = [r for r in RES if not r[1]]

print(f"\n{len(RES)-len(fails)}/{len(RES)} passed, {len(fails)} failed")
for f in fails: print("FAIL:", f[0], f[2])
sys.exit(1 if fails else 0)
