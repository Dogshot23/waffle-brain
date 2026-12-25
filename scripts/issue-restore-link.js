#!/usr/bin/env node
// OWNER TOOL (run on your own computer, never on the website). Makes a 30-minute restore link for a buyer you have
// checked in the Stripe dashboard, for use until email delivery is approved.
//   PREMIUM_TOKEN_SECRET=... node scripts/issue-restore-link.js cs_live_XXXX
'use strict';
const { sign } = require('../netlify/functions/_premium/core');
const sid = process.argv[2]; if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sid || '') || !process.env.PREMIUM_TOKEN_SECRET) { console.error('usage: PREMIUM_TOKEN_SECRET=... node scripts/issue-restore-link.js cs_live_...'); process.exit(1); }
const t = Math.floor(Date.now() / 1000);
console.log(`${process.env.SITE_URL || 'https://wafflebrain.com'}/premium/#r=${sign({ typ: 'restore', sid, iat: t, exp: t + 1800 }, process.env.PREMIUM_TOKEN_SECRET)}`);
