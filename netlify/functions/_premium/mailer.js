'use strict';
// Email delivery for restore links. NO provider is configured: choosing one means a new account, so it needs the owner's approval.
// Until then restore requests are accepted but nothing is sent (the owner can issue a link by hand: scripts/issue-restore-link.js).
function createMailer(env) {
  if (!env.MAIL_ENDPOINT || !env.MAIL_API_KEY || !env.MAIL_FROM) return { configured: false, async send() { console.warn('[premium] restore link requested but no mail provider is configured'); return { sent: false }; } };
  return { configured: true, async send({ to, subject, text }) {
    const r = await fetch(env.MAIL_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.MAIL_API_KEY}` }, body: JSON.stringify({ from: env.MAIL_FROM, to, subject, text }) });
    return { sent: r.ok };
  } };
}
module.exports = { createMailer };
