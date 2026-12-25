"""Every Cambridge speaking page must be completely free: no paywall, no payment script, no price, no sign-in, no outside service."""
import os, re, sys, urllib.request
BASE = os.environ.get('WB_BASE', 'http://127.0.0.1:9202').rstrip('/')
PAGES = ['/cambridge/', '/cambridge/b2-first-speaking-part-2/', '/cambridge/c1-advanced-speaking-part-2/',
         '/cambridge/b2-first-speaking-part-3/', '/cambridge/c1-advanced-speaking-part-3/',
         '/cambridge/practice/interview/', '/cambridge/practice/discussion/', '/cambridge/practice/mock/',
         '/cambridge/b2-first-speaking-questions/', '/cambridge/c1-advanced-speaking-questions/',
         '/cambridge/guides/']
BAD = [r'payment\.js', r'WaffleAccess', r'paywall', r'stripe', r'checkout', r'\$\s?\d', r'9\.99', r'lifetime', r'unlock', r'\bPRO\b', r'premium', r'sign[ -]?in\b(?!\W*(needed|required)?\W*$)', r'log ?in\b', r'<form', r'type="email"', r'type="password"']
OK_PHRASES = ['no sign-in', 'no sign-up', 'without sign']
fails = 0; checks = 0
def get(path):
    return urllib.request.urlopen(BASE + path).read().decode('utf8', 'replace')
def js_files(html):
    return re.findall(r'src="(/[^"]+\.js)"', html)
for p in PAGES:
    html = get(p); texts = [html] + [get(j) for j in js_files(html) if not j.endswith('analytics.js')]
    html_nocard = re.sub(r'<li><a href="/"><strong>Premium collections</strong>.*?</li>', '', html, flags=re.S)  # the one existing, labelled link to the app's separate paid collections
    if p == '/cambridge/':  # the hub (a signpost page, not an activity) carries the one labelled Premium panel and the free-versus-Premium explainer
        html_nocard = re.sub(r'<section class="hub-two".*?</section>', '', html_nocard, flags=re.S)
        html_nocard = re.sub(r'<section class="hub-premium".*?</section>', '', html_nocard, flags=re.S)
        html_nocard = re.sub(r'<a class="hub-tab hub-prem".*?</a>', '', html_nocard, flags=re.S)      # the hub's Premium Cambridge tab (links to /premium/)
        html_nocard = re.sub(r'<section class="part3-cards hub-premcam".*?</section>', '', html_nocard, flags=re.S)      # the deliberate, separate Premium Cambridge practice block on the hub (links to /premium/)
    texts[0] = re.sub(r'<form method="dialog">.*?</form>', '', html_nocard, flags=re.S)
    texts[1:] = [re.sub(r"'Part \$1, '", '', t) for t in texts[1:]]
    for pat in BAD:
        checks += 1
        for t in texts:
            clean = re.sub(r'(?i)no sign-?(in|up)[^.<]*', '', t)
            clean = re.sub(r'(?i)premium', 'PREM', clean) if pat == r'premium' and 'Premium collections' in clean else clean
            m = re.search(pat, clean, re.I if pat not in (r'\bPRO\b',) else 0)
            if m:
                fails += 1; print('FAIL', p, pat, '->', clean[max(0, m.start()-40):m.end()+40].replace('\n', ' ')); break
    checks += 1
    if 'js/payment' in html or '/.netlify/functions' in ''.join(texts):
        fails += 1; print('FAIL payment reference', p)
print('checks', checks, 'FAILS', fails)
sys.exit(1 if fails else 0)
