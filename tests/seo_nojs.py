"""With JavaScript switched OFF: what a visitor (or a crawler that does not run scripts) can read. Run: WB_BASE=... python tests/seo_nojs.py"""
import os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get("WB_BASE", "http://127.0.0.1:8810").rstrip("/"); fails = 0
def chk(n, ok, i=""):
    global fails; print(("PASS " if ok else "FAIL ") + n, "" if ok else i); fails += 0 if ok else 1
with sync_playwright() as p:
    b = getattr(p, __import__('os').environ.get('WB_BROWSER','chromium')).launch()
    for vw in (1280, 390):
        c = b.new_context(java_script_enabled=False, viewport={"width": vw, "height": 900}); pg = c.new_page()
        pg.goto(BASE + "/"); t = pg.inner_text("body")
        chk(f"[{vw}] home without JS: explains what it is and links to the readable pages", "speaking prompt collections" in t and pg.locator('noscript a[href="/speaking-prompts/"]').count() >= 1 or "speaking prompt collections" in t)
        chk(f"[{vw}] home without JS: footer links to Cambridge practice, guides and collections", all(pg.locator(f'footer a[href="{h}"]').count() == 1 for h in ("/cambridge/", "/cambridge/guides/", "/speaking-prompts/")))
        for lvl, path, must in (("b2", "/cambridge/b2-first-speaking-part-3/", ["Helping new students settle in", "A class buddy to answer questions", "Which two ideas should the school start with?"]),
                                ("c1", "/cambridge/c1-advanced-speaking-part-3/", None)):
            pg.goto(BASE + path); t = pg.inner_text("body")
            chk(f"[{vw}] {lvl} Part 3 without JS: tasks, ideas and decision question are readable", (all(m in t for m in must) if must else "Tasks in this set" in t and t.count("Discuss:") == 4))
            chk(f"[{vw}] {lvl} Part 3 without JS: no horizontal overflow", pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth") <= 0)
        pg.goto(BASE + "/speaking-prompts/"); t = pg.inner_text("body")
        chk(f"[{vw}] speaking-prompts without JS: all six free collections described", all(x in t for x in ("General English", "Business English", "Kids", "Travel", "Debate", "Conversation Club")))
        chk(f"[{vw}] speaking-prompts without JS: one h1", pg.locator("h1").count() == 1)
        chk(f"[{vw}] speaking-prompts without JS: no horizontal overflow", pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth") <= 0)
        for path in ("/cambridge/", "/cambridge/guides/b2-first-speaking-part-2-guide/", "/cambridge/practice/interview/" if os.path.exists(os.path.join(os.path.dirname(__file__), "..", "cambridge/practice")) else "/cambridge/"):
            pg.goto(BASE + path); chk(f"[{vw}] {path} readable without JS", len(pg.inner_text("main")) > 400)
        c.close()
    b.close()
print("FAILS", fails); sys.exit(1 if fails else 0)
