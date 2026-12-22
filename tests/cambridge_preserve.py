"""Compares this tree with the live version (git ref in WB_LIVE_REF, default origin/main):
every live URL, canonical, title, description and internal link on the Cambridge pages must still exist.
Deliberate changes are listed in ALLOWED and are reported, not hidden."""
import re, subprocess, os, sys
REF = os.environ.get('WB_LIVE_REF', 'origin/main')
def live(path): return subprocess.run(['git', 'show', f'{REF}:{path}'], capture_output=True).stdout.decode('utf8', 'replace')
def now(path):
    try: return open(path, encoding='utf8').read()
    except FileNotFoundError: return ''
def meta(h):
    t = re.search(r'<title>(.*?)</title>', h, re.S); d = re.search(r'<meta name="description" content="(.*?)"', h)
    c = re.search(r'<link rel="canonical" href="(.*?)"', h)
    return (t and t.group(1)), (d and d.group(1)), (c and c.group(1))
def links(h): return set(re.findall(r'href="(/[^"#?]*)', h))
ALLOWED = {'cambridge/index.html': 'hub retitled for all four parts (owner approved to review)'}
pages = [l for l in subprocess.run(['git', 'ls-tree', '-r', '--name-only', REF, 'cambridge', 'speaking-prompts'], capture_output=True).stdout.decode().split('\n') if l.endswith('index.html')]
fails = 0; notes = []
for pg in pages:
    a, b = live(pg), now(pg)
    if not b: fails += 1; print('FAIL missing page', pg); continue
    ma, mb = meta(a), meta(b)
    if ma[2] != mb[2]: fails += 1; print('FAIL canonical changed', pg, ma[2], mb[2])
    if (ma[0], ma[1]) != (mb[0], mb[1]):
        if pg in ALLOWED: notes.append((pg, ALLOWED[pg], ma[0], mb[0]))
        else: fails += 1; print('FAIL title/description changed', pg, '\n  live:', ma[:2], '\n  now :', mb[:2])
    lost = links(a) - links(b)
    if lost: fails += 1; print('FAIL internal links lost on', pg, sorted(lost))
sm_live = set(re.findall(r'<loc>(.*?)</loc>', live('sitemap.xml'))); sm_now = set(re.findall(r'<loc>(.*?)</loc>', now('sitemap.xml')))
gone = sm_live - sm_now
for g in gone:
    if g.rstrip('/').endswith('wafflebrain-kids'): notes.append(('sitemap', 'Kids URL removed on purpose (noindex)', g, ''))
    else: fails += 1; print('FAIL URL removed from sitemap', g)
print('pages compared', len(pages), '| deliberate changes:'); [print('  -', n[0], '|', n[1], '|', n[2], '=>', n[3]) for n in notes]
print('FAILS', fails); sys.exit(1 if fails else 0)
