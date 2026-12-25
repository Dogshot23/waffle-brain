'use strict';
// LOCAL TEST SERVER: serves the site like Netlify (internal paths answer 404) and runs the Premium functions against MOCKED Stripe records.
// node tests/premium_dev_server.js [port]   Test helpers: /__test/outbox, /__test/clock?offset=SECONDS, /__test/refund?sid=...
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const core = require('../netlify/functions/_premium/core'); const { createMemoryStore } = require('../netlify/functions/_premium/store'); const F = require('./premium_fixtures');
const ROOT = path.join(__dirname, '..'), PORT = +process.argv[2] || 9440;
const PACK = process.env.PACK_DIR || path.join(ROOT, '..', '23_premium_rc');
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-premium-dev-'));
cp.execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build-premium-data.js'), PACK, dataDir, process.env.PHOTO_DIR || path.join(__dirname, '..', '..', '36_premium_part2', 'web_private')], { env: { ...process.env, PREMIUM_CONTENT_KEY: F.ENV.PREMIUM_CONTENT_KEY } });
const stripe = F.makeStripe(F.defaultSessions()), mailer = F.makeMailer(); let offset = 0;
const clockNow = () => Math.floor(Date.now() / 1000) + offset; const h = core.createHandlers({ stripe, mailer, store: createMemoryStore(clockNow), env: F.ENV, now: clockNow, dataDir });
const BLOCK = [/^\/netlify\//, /^\/tests\//, /^\/scripts\//, /^\/docs\//, /^\/design\//, /^\/CLAUDE\.md$/, /^\/package(-lock)?\.json$/, /^\/\.git/];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml' };
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'); let p = decodeURIComponent(u.pathname);
  const done = (code, body, headers) => { res.writeHead(code, headers || {}); res.end(body); };
  if (p === '/__test/outbox') return done(200, JSON.stringify(mailer.outbox), { 'Content-Type': 'application/json' });
  if (p === '/__test/clock') { offset = +u.searchParams.get('offset') || 0; return done(200, 'ok'); }
  if (p === '/__test/refund') { stripe.setRefunded(u.searchParams.get('sid')); return done(200, 'ok'); }
  if (p.startsWith('/.netlify/functions/')) {
    const name = p.slice('/.netlify/functions/'.length).replace(/^premium-/, ''); const fn = h[name];
    if (!fn || !/^(restore|claim|refresh|share|revoke|content)$/.test(name)) return done(404, 'not found');
    let body = ''; req.on('data', (c) => { body += c; if (body.length > 10000) req.destroy(); });
    return req.on('end', async () => { const q = Object.fromEntries(u.searchParams);
      const r = await fn({ httpMethod: req.method, headers: Object.fromEntries(Object.entries(req.headers)), queryStringParameters: q, body });
      done(r.statusCode, r.body, r.headers); });
  }
  if (BLOCK.some((b) => b.test(p))) return done(404, 'not found');
  if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return done(404, 'not found');
  done(200, fs.readFileSync(f), { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
}).listen(PORT, '127.0.0.1', () => console.log('premium dev server on', PORT));
