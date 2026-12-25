#!/usr/bin/env node
// Builds the ENCRYPTED Premium content blobs from the reviewed pack (never plain text, never in a public file).
//   PREMIUM_CONTENT_KEY=<32 bytes base64> node scripts/build-premium-data.js <pack folder> [<output folder>]
// <pack folder> contains data/part3-premium.json and data/mock-packs.json (the 23_premium_rc release candidate).
'use strict';
const fs = require('fs'), path = require('path');
const { encryptJson, contentKey } = require('../netlify/functions/_premium/core');
const pack = process.argv[2]; const outDir = process.argv[3] || path.join(__dirname, '..', 'netlify', 'functions', '_premium', 'data');
if (!pack) { console.error('usage: build-premium-data.js <pack folder> [<output folder>]'); process.exit(1); }
const key = contentKey(process.env);
const P3 = JSON.parse(fs.readFileSync(path.join(pack, 'data', 'part3-premium.json'), 'utf8'));
const MP = JSON.parse(fs.readFileSync(path.join(pack, 'data', 'mock-packs.json'), 'utf8')).packs;
const FREE = new Set(['b2-prem-05', 'c1-prem-05', 'b2-mock-p01', 'c1-mock-p01']);   // free samples
const items = [], blobs = {};
for (const lv of Object.keys(P3.tasks)) for (const t of P3.tasks[lv]) { items.push({ id: t.id, kind: 'task', level: lv, title: t.title, topic: t.topic, free: FREE.has(t.id) }); blobs[t.id] = { ...t, kind: 'task', guidanceNote: P3.guidanceNote, exampleNote: P3.exampleNote }; }
for (const lv of Object.keys(MP)) for (const m of MP[lv]) { const t = P3.tasks[lv].find((x) => x.id === m.part3Task); items.push({ id: m.id, kind: 'mock', level: lv, title: m.title, topic: t.topic, free: FREE.has(m.id) }); blobs[m.id] = { ...m, kind: 'mock', level: lv, part3: t, guidanceNote: P3.guidanceNote }; }
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'catalogue.enc'), encryptJson({ items }, key));
for (const id of Object.keys(blobs)) fs.writeFileSync(path.join(outDir, id + '.enc'), encryptJson(blobs[id], key));
fs.writeFileSync(path.join(outDir, 'MANIFEST.json'), JSON.stringify({ synthetic: !!P3.synthetic, items: items.length }));   // plaintext on purpose: the production guard reads it
console.log('encrypted', items.length, 'items into', outDir);
