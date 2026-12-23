"""Checks for the generated Speaking question pages (B2 First and C1 Advanced, Part 1 and Part 4).
Run with the site served locally:  WB_BASE=http://127.0.0.1:9430 python tests/question_pages.py"""
import os, re, sys, json, urllib.request, urllib.error, html
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B = os.environ.get("WB_BASE", "http://127.0.0.1:8810").rstrip("/")
ACK = "Independent Cambridge-style practice material written for WaffleBrain. It is not affiliated with or endorsed by Cambridge University Press &amp; Assessment, and it is not official exam material."
PAGES = {"b2": "/cambridge/b2-first-speaking-questions/", "c1": "/cambridge/c1-advanced-speaking-questions/"}
fails = 0
def chk(name, cond, detail=""):
    global fails
    if not cond: fails += 1
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else " :: " + str(detail)[:200]))
def status(path):
    try: return urllib.request.urlopen(B + path).status
    except urllib.error.HTTPError as e: return e.code
def get(path): return urllib.request.urlopen(B + path).read().decode("utf8")

D = lambda n: json.load(open(os.path.join(ROOT, "cambridge", "practice", "data", n), encoding="utf8"))
Q, LK, BK = D("questions.json"), D("part4-links.json"), D("bank-extra.json")
sm = open(os.path.join(ROOT, "sitemap.xml"), encoding="utf8").read()

for lv, path in PAGES.items():
    h = get(path); txt = re.sub(r"<script.*?</script>", "", h, flags=re.S)
    t = html.unescape(re.search(r"<title>(.*?)</title>", h).group(1)); d = html.unescape(re.search(r'<meta name="description" content="(.*?)">', h).group(1))
    chk(f"{lv} title <= 65 chars", len(t) <= 65, (len(t), t)); chk(f"{lv} description <= 160 chars", len(d) <= 160, len(d))
    chk(f"{lv} canonical self-referencing", f'<link rel="canonical" href="https://wafflebrain.com{path}">' in h)
    chk(f"{lv} exactly one h1", len(re.findall(r"<h1[ >]", h)) == 1)
    chk(f"{lv} no inline script", not re.findall(r"<script(?![^>]*\bsrc=)(?![^>]*application/ld\+json)[^>]*>", h))
    chk(f"{lv} no inline style or style attribute", "<style" not in h and not re.search(r"\sstyle=", h))
    chk(f"{lv} CSP meta, no unsafe-inline", "Content-Security-Policy" in h and "unsafe-inline" not in h)
    chk(f"{lv} acknowledgement exact", ACK in h)
    chk(f"{lv} Open Graph tags", all(x in h for x in ('property="og:title"', 'property="og:description"', 'property="og:url"', 'property="og:image"')))
    chk(f"{lv} never calls the material official", "official" not in re.sub(re.escape(ACK), "", re.sub(r"<[^>]+>", " ", txt)).lower().replace("cambridge english exam format page", ""), re.findall(r".{30}official.{20}", txt))
    ld = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', h, re.S).group(1))
    types = [x["@type"] for x in ld["@graph"]]
    chk(f"{lv} JSON-LD BreadcrumbList + LearningResource, no ratings", types == ["BreadcrumbList", "LearningResource"] and "aggregateRating" not in h and "review" not in json.dumps(ld).lower())
    # questions present in served HTML (no JavaScript needed)
    p1 = [x for t_ in Q["themes"] for x in t_[lv]["p1"]] + [i["text"] for i in BK["items"] if i["level"] == lv and i["part"] == 1]
    p4 = [x for t_ in Q["themes"] for x in t_[lv]["p4"]] + [i["text"] for k, v in LK["links"].items() if k.startswith(lv) for i in [{"text": x} for x in v["questions"]]] + [i["text"] for i in BK["items"] if i["level"] == lv and i["part"] == 4]
    miss = [x for x in p1 + p4 if html.escape(x) not in txt]
    chk(f"{lv} all {len(p1)} Part 1 and {len(p4)} Part 4 questions are in the static HTML", not miss, miss[:3])
    chk(f"{lv} substantial content (>= 1500 words)", len(re.sub(r"<[^>]+>", " ", txt).split()) >= 1500)
    chk(f"{lv} sitemap entry once, lastmod 2026-12-23", sm.count(f"<loc>https://wafflebrain.com{path}</loc>") == 1 and re.search(re.escape(path) + r"</loc>\s*<lastmod>2026-12-23</lastmod>", sm))
    # links resolve locally
    links = sorted({u for u in re.findall(r'href="(/[^"#]*)"', h) if not u.startswith("//")})
    bad = [u for u in links if status(u) != 200]
    chk(f"{lv} all {len(links)} internal links return 200", not bad, bad)
    ex = re.findall(r'href="(/cambridge/practice/(?:interview|discussion|mock)/[^"]*)"', h)
    chk(f"{lv} practice links carry the right level parameter", len(ex) >= 6 and all(u.endswith("?level=c1") == (lv == "c1") for u in ex), ex)
    chk(f"{lv} links to guides, Part 2, Part 3 and the other level", all(x in h for x in ("/cambridge/guides/", "speaking-part-2/", "speaking-part-3/", "-speaking-questions/")))
# inbound links
hub = get("/cambridge/")
chk("hub links to both pages", all(p in hub for p in PAGES.values()))
for lv, (p2, p3) in {"b2": ("/cambridge/b2-first-speaking-part-2/", "/cambridge/b2-first-speaking-part-3/"), "c1": ("/cambridge/c1-advanced-speaking-part-2/", "/cambridge/c1-advanced-speaking-part-3/")}.items():
    chk(f"{lv} Part 2 and Part 3 pages link to the {lv} questions page", PAGES[lv] in get(p2) and PAGES[lv] in get(p3))
chk("interview and discussion pages link to both", all(p in get(x) for x in ("/cambridge/practice/interview/", "/cambridge/practice/discussion/") for p in PAGES.values()))
chk("sw.js precache untouched by Cambridge pages", "speaking-questions" not in open(os.path.join(ROOT, "sw.js"), encoding="utf8").read())
print("FAILS", fails); sys.exit(1 if fails else 0)
