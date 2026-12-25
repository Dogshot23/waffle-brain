"""Technical SEO release checks (no JavaScript for the static part). Run: WB_BASE=http://127.0.0.1:8810 python tests/seo_release.py
Checks every sitemap URL: status, one h1, title/description length and uniqueness, canonical, Open Graph and Twitter tags (image really exists,
1200x630), JSON-LD parses, internal links resolve, noindex only where intended, plus caching rules, Part 3 crawlability and the kids pages."""
import os, re, sys, json, io, urllib.request, urllib.error, urllib.parse
from html.parser import HTMLParser
BASE = os.environ.get("WB_BASE", "http://127.0.0.1:8810").rstrip("/")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
fails = 0
def chk(n, ok, i=""):
    global fails; print(("PASS " if ok else "FAIL ") + n, "" if ok else i); fails += 0 if ok else 1
def get(path, raw=False):
    try:
        r = urllib.request.urlopen(urllib.request.Request(BASE + path)); b = r.read(); return r.status, dict(r.headers), b
    except urllib.error.HTTPError as e: return e.code, dict(e.headers), b""
class P(HTMLParser):
    def __init__(s): super().__init__(); s.t = ""; s.in_t = False; s.meta = {}; s.links = []; s.h1 = 0; s.canon = None; s.ld = []; s.in_ld = False; s.robots = ""; s.hrefs = []; s.imgs = []; s.preload = []
    def handle_starttag(s, tag, a):
        a = dict(a)
        if tag == "title": s.in_t = True
        if tag == "h1": s.h1 += 1
        if tag == "meta":
            k = a.get("name") or a.get("property")
            if k: s.meta[k] = a.get("content", "")
        if tag == "link" and a.get("rel") == "canonical": s.canon = a.get("href")
        if tag == "link" and a.get("rel") == "preload": s.preload.append(a.get("href"))
        if tag == "a" and a.get("href"): s.hrefs.append(a["href"])
        if tag == "img": s.imgs.append(a)
        if tag == "script" and a.get("type") == "application/ld+json": s.in_ld = True; s.ld.append("")
    def handle_endtag(s, tag):
        if tag == "title": s.in_t = False
        if tag == "script": s.in_ld = False
    def handle_data(s, d):
        if s.in_t: s.t += d
        if s.in_ld: s.ld[-1] += d
sm = open(os.path.join(ROOT, "sitemap.xml"), encoding="utf8").read()
urls = re.findall(r"<loc>https://wafflebrain\.com(/[^<]*)</loc>", sm)
chk("sitemap has URLs", len(urls) >= 13, len(urls))
chk("sitemap: no duplicates", len(set(urls)) == len(urls))
chk("sitemap: kids dev app is not listed (it is noindex)", "/wafflebrain-kids/" not in urls)
chk("sitemap: /speaking-prompts/ listed", "/speaking-prompts/" in urls)
for lm in re.findall(r"<lastmod>([^<]+)</lastmod>", sm): 
    if not re.match(r"^\d{4}-\d\d-\d\d$", lm): chk("sitemap lastmod valid " + lm, False)
titles, descs, ogt = {}, {}, {}
seen_links = set()
for u in urls:
    st, h, b = get(u); chk(f"{u} returns 200", st == 200, st)
    if st != 200: continue
    p = P(); p.feed(b.decode("utf8", "replace")); t = p.t.strip(); d = p.meta.get("description", "")
    chk(f"{u} exactly one h1", p.h1 == 1, p.h1)
    chk(f"{u} title 20-70 chars", 20 <= len(t) <= 70, (len(t), t))
    chk(f"{u} description 70-175 chars", 70 <= len(d) <= 175, len(d))
    chk(f"{u} title unique", t not in titles, titles.get(t)); titles[t] = u
    chk(f"{u} description unique", d not in descs, descs.get(d)); descs[d] = u
    chk(f"{u} canonical is itself", p.canon == "https://wafflebrain.com" + u, p.canon)
    chk(f"{u} indexable", "noindex" not in (p.meta.get("robots", "")).lower())
    for k in ("og:title", "og:description", "og:image", "og:url", "twitter:card"):
        chk(f"{u} has {k}", bool(p.meta.get(k)), "missing")
    if p.meta.get("og:url"): chk(f"{u} og:url equals canonical", p.meta["og:url"] == p.canon, p.meta["og:url"])
    chk(f"{u} social title unique to this page", p.meta.get("og:title") not in ogt, ogt.get(p.meta.get("og:title"))); ogt[p.meta.get("og:title")] = u
    oi = p.meta.get("og:image", "")
    if oi.startswith("https://wafflebrain.com/"):
        st2, h2, b2 = get(oi.replace("https://wafflebrain.com", "")); ok = st2 == 200
        dims = None
        if ok:
            try:
                from PIL import Image; dims = Image.open(io.BytesIO(b2)).size
            except Exception: pass
        chk(f"{u} og:image exists and is 1200x630", ok and dims == (1200, 630), (st2, dims))
    for blk in p.ld:
        try: json.loads(blk); okj = True
        except Exception as e: okj = False
        chk(f"{u} JSON-LD parses", okj)
    for im in p.imgs: chk(f"{u} img has alt attribute ({im.get('src')})", "alt" in im)
    for hr in p.hrefs:
        if hr.startswith(("http", "mailto:", "#", "javascript:")): continue
        path = urllib.parse.urljoin(u, hr).split("#")[0].split("?")[0]
        if path in seen_links: continue
        seen_links.add(path); st3, _, _ = get(path); chk(f"link {path} (from {u}) resolves", st3 == 200, st3)
# kids pages
for k in ("/wafflebrain-kids/", "/wafflebrain-kids/student.html"):
    st, h, b = get(k); p = P(); p.feed(b.decode("utf8", "replace"))
    chk(f"{k} is noindex", "noindex" in p.meta.get("robots", "").lower())
    chk(f"{k} title has no '(Dev)'", "(Dev)" not in p.t and len(p.t.strip()) > 15, p.t)
st, h, b = get("/wafflebrain-kids/"); p = P(); p.feed(b.decode("utf8", "replace")); chk("kids hub has a description", len(p.meta.get("description", "")) > 60)
# Part 3 crawlability, raw HTML
for lvl, path in (("b2", "/cambridge/b2-first-speaking-part-3/"), ("c1", "/cambridge/c1-advanced-speaking-part-3/")):
    import html as _h; raw = _h.unescape(get(path)[2].decode("utf8")); tasks = json.load(open(os.path.join(ROOT, "cambridge/part3/part3-tasks.json"), encoding="utf8"))["tasks"]
    mine = [t for t in tasks if t["level"] == lvl]
    chk(f"{path} raw HTML lists all {len(mine)} tasks", all(t["title"] in raw for t in mine))
    chk(f"{path} raw HTML lists every idea and decision question", all(o in raw for t in mine for o in t["options"]) and all(t["decision"] in raw for t in mine))
    chk(f"{path} raw HTML has no 'Loading...'", "Loading..." not in raw)
    chk(f"{path} teacher notes are not in the static list", not any(n in raw.split('Tasks in this set')[1].split('Student link')[0] for t in mine for n in t["teacherNotes"][:1]))
# home / student noscript and preloads
raw = get("/")[2].decode("utf8"); chk("home has noscript note with links", "<noscript>" in raw and "/speaking-prompts/" in raw)
for pth in ("/", "/student.html"):
    p = P(); p.feed(get(pth)[2].decode("utf8")); chk(pth + " preloads the prompt data", "data/waffles.json" in p.preload, p.preload)
    chk(pth + " preloads the two main fonts", sum("woff2" in (x or "") for x in p.preload) == 2, p.preload)
# caching rules: parse netlify.toml
toml = open(os.path.join(ROOT, "netlify.toml"), encoding="utf8").read()
hdr = re.findall(r'\[\[headers\]\]\s*for\s*=\s*"([^"]+)"\s*\[headers\.values\]\s*(.*?)(?=\[\[|\Z)', toml, re.S)
fors = [f for f, _ in hdr]
chk("caching: only /fonts/* and /images/* have header rules", sorted(fors) == ["/fonts/*", "/images/*"], fors)
chk("caching: nothing touches functions, payment.js, html, js, css, json or sw.js", not any(("netlify" in f or ".js" in f or ".html" in f or "*" == f or f in ("/", "/*")) for f in fors))
for f, v in hdr:
    cc = re.search(r'Cache-Control\s*=\s*"([^"]+)"', v).group(1); m = re.search(r"max-age=(\d+)", cc).group(1)
    chk(f"caching: {f} max-age <= 30 days and not immutable", int(m) <= 2592000 and "immutable" not in cc, cc)
st, h, _ = get("/index.html"); chk("caching: index.html still revalidates", "max-age=0" in h.get("Cache-Control", "") or "no-cache" in h.get("Cache-Control", ""), h.get("Cache-Control"))
st, h, _ = get("/data/waffles.json"); chk("caching: waffles.json still revalidates", "max-age=0" in h.get("Cache-Control", ""), h.get("Cache-Control"))
st, h, _ = get("/sw.js"); chk("caching: sw.js still revalidates", "max-age=0" in h.get("Cache-Control", ""), h.get("Cache-Control"))
st, h, _ = get("/js/payment.js"); chk("caching: payment.js still revalidates", "max-age=0" in h.get("Cache-Control", ""), h.get("Cache-Control"))
st, h, _ = get("/fonts/fraunces-latin.woff2"); chk("caching: fonts cached", "max-age=2592000" in h.get("Cache-Control", ""), h.get("Cache-Control"))
st, h, _ = get("/images/logo-clean.webp"); chk("caching: images cached 1 day", "max-age=86400" in h.get("Cache-Control", ""), h.get("Cache-Control"))
# service worker lists the new logo files and the cache version moved on
sw = open(os.path.join(ROOT, "sw.js"), encoding="utf8").read()
chk("sw.js precaches the webp logos", "images/logo-clean.webp" in sw and "images/logo-clean-light.webp" in sw and "logo-clean.png" not in sw)
chk("sw.js cache version bumped (v9 or later)", bool(re.search(r"CACHE_VERSION = 'v(9|1\d)'", sw)))
chk("sw.js never stores payment-function requests", "startsWith('/.netlify/')" in sw)
for f in re.findall(r"^\s+'([^']+)',?\s*$", sw, re.M):
    if f in ("./",): continue
    if not os.path.exists(os.path.join(ROOT, f)): chk("sw.js precache file exists: " + f, False)
# payment code untouched
import subprocess
d = subprocess.run(["git", "diff", "--stat", "origin/main", "--", "js/payment.js", "netlify/functions/create-checkout.js", "netlify/functions/verify-checkout.js"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
chk("payment files untouched (git diff against origin/main is empty)", d == "", d)
# the Stripe library entry must be unchanged (the approved @netlify/blobs addition is the only dependency change allowed)
import json as _j
_old = subprocess.run(["git", "show", "origin/main:package.json"], cwd=ROOT, capture_output=True, text=True).stdout
_new = open(os.path.join(ROOT, "package.json"), encoding="utf8").read()
chk("package.json: stripe dependency unchanged", _j.loads(_old).get("dependencies", {}).get("stripe") == _j.loads(_new).get("dependencies", {}).get("stripe"))
print("FAILS", fails); sys.exit(1 if fails else 0)
