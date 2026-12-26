#!/usr/bin/env node
// Builds the ENCRYPTED Premium content blobs from the reviewed pack (never plain text, never in a public file).
//   PREMIUM_CONTENT_KEY=<32 bytes base64> node scripts/build-premium-data.js <pack folder> [<output folder>] [<photo folder>]
// <photo folder> (optional) holds the private web WebP files (bank-*.webp and bank-*-large.webp) of the Part 2 photograph items; they are encrypted one by one (never copied as WebP).
// <pack folder> contains data/part3-premium.json and data/mock-packs.json (the 23_premium_rc release candidate).
'use strict';
const fs = require('fs'), path = require('path');
const { encryptJson, encryptBuf, contentKey } = require('../netlify/functions/_premium/core');
const pack = process.argv[2]; const outDir = process.argv[3] || path.join(__dirname, '..', 'netlify', 'functions', '_premium', 'data');
if (!pack) { console.error('usage: build-premium-data.js <pack folder> [<output folder>]'); process.exit(1); }
const photoDir = process.argv[4];
const key = contentKey(process.env);
const P3 = JSON.parse(fs.readFileSync(path.join(pack, 'data', 'part3-premium.json'), 'utf8'));
const MP = JSON.parse(fs.readFileSync(path.join(pack, 'data', 'mock-packs.json'), 'utf8')).packs;
const FREE = new Set(['b2-prem-05', 'c1-prem-05', 'b2-mock-p01', 'c1-mock-p01', 'b2-p2-04', 'c1-p2-01']);   // free samples
const items = [], blobs = {};
for (const lv of Object.keys(P3.tasks)) for (const t of P3.tasks[lv]) { items.push({ id: t.id, kind: 'task', level: lv, title: t.title, topic: t.topic, free: FREE.has(t.id) }); blobs[t.id] = { ...t, kind: 'task', guidanceNote: P3.guidanceNote, exampleNote: P3.exampleNote }; }
for (const lv of Object.keys(MP)) for (const m of MP[lv]) { const t = P3.tasks[lv].find((x) => x.id === m.part3Task); items.push({ id: m.id, kind: 'mock', level: lv, title: m.title, topic: t.topic, free: FREE.has(m.id) }); blobs[m.id] = { ...m, kind: 'mock', level: lv, part3: t, guidanceNote: P3.guidanceNote }; }
const imgBlobs = {};
const mp2file = path.join(pack, 'data', 'mock-packs-p2.json');      // Premium mock tests whose two Part 2 turns use the Premium photograph items
const mockP2 = fs.existsSync(mp2file) ? JSON.parse(fs.readFileSync(mp2file, 'utf8')).packs : {};
const p2file = path.join(pack, 'data', 'part2-premium.json');
if (fs.existsSync(p2file)) {
  const P2 = JSON.parse(fs.readFileSync(p2file, 'utf8'));
  if (!photoDir) { console.error('part2-premium.json found: the photo folder (4th argument) is required'); process.exit(1); }
  for (const lv of Object.keys(P2.tasks)) for (const t of P2.tasks[lv]) {
    items.push({ id: t.id, kind: 'part2', level: lv, title: t.title, topic: t.topic, free: FREE.has(t.id), images: t.images.map((x) => ({ k: x.k })) });
    blobs[t.id] = { ...t, ack: P2.ack, independence: P2.independence, note: P2.note };
    for (const im of t.images) for (const [sz, suf] of [['std', ''], ['lg', '-large']]) {
      const f = path.join(photoDir, im.file + suf + '.webp'); imgBlobs[t.id + '.' + im.k + '.' + sz] = encryptBuf(fs.readFileSync(f), key);
    }
  }
}
for (const lv of Object.keys(mockP2)) for (const m of mockP2[lv]) {
  const t = P3.tasks[lv].find((x) => x.id === m.part3Task), parts = m.part2Premium.map((id) => blobs[id]);
  if (!t || parts.some((x) => !x)) throw new Error('mock ' + m.id + ' names an unknown item');
  items.push({ id: m.id, kind: 'mock', level: lv, title: m.title, topic: t.topic, free: false, p2: m.part2Premium });
  blobs[m.id] = { ...m, kind: 'mock', level: lv, part3: t, guidanceNote: P3.guidanceNote, photoParts: parts.map((x) => ({ ...x, ack: undefined })) };
}
fs.mkdirSync(outDir, { recursive: true });
for (const n of Object.keys(imgBlobs)) fs.writeFileSync(path.join(outDir, n + '.img.enc'), imgBlobs[n]);
fs.writeFileSync(path.join(outDir, 'catalogue.enc'), encryptJson({ items }, key));
for (const id of Object.keys(blobs)) fs.writeFileSync(path.join(outDir, id + '.enc'), encryptJson(blobs[id], key));
fs.writeFileSync(path.join(outDir, 'MANIFEST.json'), JSON.stringify({ synthetic: !!P3.synthetic, items: items.length }));   // plaintext on purpose: the production guard reads it
console.log('encrypted', items.length, 'items into', outDir);
