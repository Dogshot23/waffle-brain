"""Automated accessibility scan (axe-core) of the main page types, dark + light, normal and 200% (simulated) windows.
One-time set-up:  cd tests && mkdir .axe && cd .axe && npm init -y && npm install axe-core      (the folder is git-ignored)
Run: python tests/a11y_axe.py   Fails on serious or critical findings. Automated scans find only part of the problems; the checklist still needs a manual look."""
import os, sys, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('WB_BASE', 'http://127.0.0.1:9434').rstrip('/')
AX = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.axe', 'node_modules', 'axe-core', 'axe.min.js')
if not os.path.exists(AX): print('axe-core not installed (see the top of this file); skipped'); sys.exit(0)
SRC = open(AX, encoding='utf8').read()
PAGES = ['/index.html', '/student.html', '/cambridge/', '/cambridge/b2-first-speaking-part-2/', '/cambridge/b2-first-speaking-part-3/', '/cambridge/practice/interview/', '/cambridge/practice/mock/', '/cambridge/b2-first-speaking-questions/', '/cambridge/guides/', '/speaking-prompts/', '/cambridge/b1-preliminary/', '/cambridge/b1-preliminary-speaking-part-1/', '/cambridge/b1-preliminary-speaking-part-2/', '/cambridge/b1-preliminary-speaking-part-3/', '/cambridge/b1-preliminary-speaking-part-4/', '/cambridge/b1-preliminary-mock-test/']
found = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for (w, h, z) in ((1366, 768, 1), (683, 384, 2)):
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=z, bypass_csp=True)
        for theme in ('dark', 'light'):
            for path in PAGES:
                pg = ctx.new_page(); pg.add_init_script(f"try{{localStorage.setItem('wb_theme','{theme}')}}catch(e){{}}"); pg.goto(BASE + path); pg.wait_for_timeout(300); pg.evaluate(SRC)
                res = pg.evaluate("async () => (await axe.run(document, { runOnly: ['wcag2a','wcag2aa','wcag21a','wcag21aa','best-practice'] })).violations.map(v => ({id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, eg: v.nodes[0].target.join(' ').slice(0, 80)}))")
                for v in res: found.setdefault((path, v['id'], v['impact'], v['help']), []).append(f"{w}px/{theme}: {v['n']} e.g. {v['eg']}")
                pg.close()
        ctx.close()
    b.close()
bad = 0
for (path, id_, imp, help_), v in found.items():
    print(f"{'FAIL' if imp in ('serious','critical') else 'note'} [{imp}] {path} {id_}: {help_} ({len(v)} cases) e.g. {v[0]}"); bad += imp in ('serious', 'critical')
print('serious/critical findings:', bad); sys.exit(1 if bad else 0)
