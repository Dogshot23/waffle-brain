'use strict';
// Email delivery through Resend (https://resend.com/docs/api-reference/emails/send-email): POST https://api.resend.com/emails, Bearer key.
// NO account exists yet. Without RESEND_API_KEY and MAIL_FROM the mailer refuses (throws), so nothing is ever "sent" silently.
// Use a "Sending access" API key restricted to the sending domain. Never log the key, the address or the body.
function createMailer(env, fetchImpl = (...a) => fetch(...a)) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) return { configured: false, async send() { throw new Error('mail_not_configured'); } };
  return { configured: true, async send({ to, subject, text, html, idempotencyKey }) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 8000);
    try {
      const r = await fetchImpl('https://api.resend.com/emails', { method: 'POST', signal: ctl.signal,
        headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json', ...(idempotencyKey ? { 'Idempotency-Key': String(idempotencyKey).slice(0, 200) } : {}) },
        body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text, html, ...(env.MAIL_REPLY_TO ? { reply_to: env.MAIL_REPLY_TO } : {}), tags: [{ name: 'kind', value: 'premium_restore' }] }) });
      if (!r.ok) throw new Error('mail_failed_' + r.status);     // 429 = free quota used up, 4xx = setup problem, 5xx = Resend outage
      return { sent: true };
    } finally { clearTimeout(timer); }
  } };
}
module.exports = { createMailer };
