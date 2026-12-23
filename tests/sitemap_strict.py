"""Strict sitemap check: well-formed XML, every <url> has exactly one <loc>, one <lastmod> (YYYY-MM-DD), no duplicates,
<loc> count equals <url> count, every address is https://wafflebrain.com/..., and every listed page exists locally. (Added after a merge once put two addresses in one block.)"""
import re, sys, os, xml.dom.minidom as m
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d = m.parse(os.path.join(ROOT, 'sitemap.xml')); us = d.getElementsByTagName('url'); fails = 0
def bad(msg):
    global fails; fails += 1; print('FAIL', msg)
locs = []
for u in us:
    l = u.getElementsByTagName('loc'); lm = u.getElementsByTagName('lastmod')
    if len(l) != 1: bad('url block has %d <loc>' % len(l)); continue
    loc = l[0].firstChild.data.strip(); locs.append(loc)
    if len(lm) != 1 or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', lm[0].firstChild.data.strip()): bad('lastmod problem for ' + loc)
    if not loc.startswith('https://wafflebrain.com/'): bad('not on site: ' + loc)
    path = loc.replace('https://wafflebrain.com/', ''); f = os.path.join(ROOT, path, 'index.html') if path.endswith('/') or path == '' else os.path.join(ROOT, path)
    if not os.path.exists(f): bad('page missing locally: ' + loc)
if len(set(locs)) != len(locs): bad('duplicate addresses')
if len(d.getElementsByTagName('loc')) != len(us): bad('loc count != url count')
print('urls', len(us), 'FAILS', fails); sys.exit(1 if fails else 0)
