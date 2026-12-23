"""Layout-shift budgets (Chromium, Slow-4G-like network) and the introduction strip. Run: WB_BASE=... python tests/seo_layout_shift.py"""
import os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get("WB_BASE", "http://127.0.0.1:8810").rstrip("/"); fails = 0
def chk(n, ok, i=""):
    global fails; print(("PASS " if ok else "FAIL ") + n, "" if ok else i); fails += 0 if ok else 1
INIT = "window.__cls=0;new PerformanceObserver(l=>{for(const e of l.getEntries()){if(!e.hadRecentInput)window.__cls+=e.value}}).observe({type:'layout-shift',buffered:true});"
# (page, desktop budget, mobile budget). "Good" in web.dev terms is 0.1.
BUDGET = [("/", 0.12, 0.06), ("/student.html", 0.08, 0.1), ("/cambridge/", 0.05, 0.08), ("/cambridge/b2-first-speaking-part-2/", 0.1, 0.05), ("/cambridge/c1-advanced-speaking-part-2/", 0.1, 0.05),
          ("/cambridge/b2-first-speaking-part-3/", 0.1, 0.1), ("/cambridge/c1-advanced-speaking-part-3/", 0.1, 0.1), ("/cambridge/guides/", 0.05, 0.05),
          ("/cambridge/b2-first-speaking-questions/", 0.05, 0.05), ("/cambridge/c1-advanced-speaking-questions/", 0.05, 0.05)]
with sync_playwright() as p:
    b = getattr(p, __import__('os').environ.get('WB_BROWSER','chromium')).launch()
    for path, bd, bm in BUDGET:
        for (w, h, bud, tag) in ((1280, 800, bd, "desktop"), (390, 844, bm, "mobile")):
            vals = []
            for _ in range(2):
                c = b.new_context(viewport={"width": w, "height": h}, service_workers="block"); pg = c.new_page(); cdp = c.new_cdp_session(pg); cdp.send("Network.enable")
                cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": 150, "downloadThroughput": 1.6e6 / 8, "uploadThroughput": 750e3 / 8})
                pg.add_init_script(INIT); pg.goto(BASE + path, wait_until="load"); pg.wait_for_timeout(2500); vals.append(pg.evaluate("window.__cls")); c.close()
            m = max(vals); chk(f"CLS {path} {tag} <= {bud} (got {m:.3f})", m <= bud, vals)
    # introduction strip: shows for a first visit, never flashes for a returning visitor
    c = b.new_context(viewport={"width": 1280, "height": 800}, service_workers="block"); pg = c.new_page(); pg.goto(BASE + "/"); pg.wait_for_timeout(800)
    chk("intro strip visible on first visit (desktop)", pg.locator("#intro").is_visible())
    pg.click("#intro-close"); chk("intro strip closes", not pg.locator("#intro").is_visible())
    pg.reload(); pg.wait_for_timeout(300); chk("intro stays closed after reload", not pg.locator("#intro").is_visible())
    chk("dismissed flag is set on <html> before scripts run", pg.evaluate("document.documentElement.hasAttribute('data-intro-dismissed')"))
    c.close()
    c = b.new_context(viewport={"width": 1280, "height": 800}, service_workers="block"); c.add_init_script("localStorage.setItem('wb_intro_dismissed','1')"); pg = c.new_page()
    pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>{window.__introSeen=!!document.getElementById('intro')&&getComputedStyle(document.getElementById('intro')).display!=='none'})")
    pg.goto(BASE + "/"); pg.wait_for_timeout(500); chk("returning visitor: intro never displayed, even before scripts finish", pg.evaluate("window.__introSeen") is False, pg.evaluate("window.__introSeen"))
    c.close()
    c = b.new_context(viewport={"width": 390, "height": 800}, service_workers="block"); pg = c.new_page(); pg.goto(BASE + "/"); pg.wait_for_timeout(500)
    chk("intro hidden on phone as before", not pg.locator("#intro").is_visible()); c.close()
    c = b.new_context(viewport={"width": 1280, "height": 800}, service_workers="block"); pg = c.new_page(); pg.goto(BASE + "/?view=compact"); pg.wait_for_timeout(500)
    chk("intro hidden in compact view as before", not pg.locator("#intro").is_visible()); c.close()
    b.close()
print("FAILS", fails); sys.exit(1 if fails else 0)
