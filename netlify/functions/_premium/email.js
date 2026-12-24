'use strict';
// The purchase-restoration email (WaffleBrain navy, cream and gold). Plain text AND HTML. No images, no tracking, no outside resources.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function restoreEmail({ link, minutes = 30, siteUrl = 'https://wafflebrain.com' }) {
  const subject = 'Your WaffleBrain Premium access link';
  const text = [
    'WaffleBrain', '', 'Here is your link to unlock the new Premium Cambridge practice on this browser.', '',
    link, '',
    `It works once and expires in ${minutes} minutes. Open it on the browser or computer you want to unlock, then press the "Unlock Premium" button on the page.`, '',
    'You do not pay again. If you bought WaffleBrain Premium, you already own this.', '',
    `Link expired or already used? Ask for a new one at ${siteUrl}/premium/ using the email address you bought with.`, '',
    'If you did not ask for this email, you can ignore it. Nobody can use the link without it, and nothing has changed on your account.', '',
    '-- WaffleBrain, free speaking prompts for English teachers', siteUrl, '',
  ].join('\n');
  const L = esc(link), S = esc(siteUrl);
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#0E2347;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#0E2347;">Your one-time link to unlock the new Premium Cambridge practice. It expires in ${minutes} minutes.</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0E2347;"><tr><td align="center" style="padding:28px 12px;">
 <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;">
  <tr><td style="padding:0 4px 14px 4px;font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:bold;color:#FFF6DD;">Waffle<span style="color:#F5B531;">Brain</span></td></tr>
  <tr><td style="background:#FFF6DD;border-radius:12px;border-top:6px solid #F5B531;padding:30px 28px;font-family:Arial,Helvetica,sans-serif;color:#0E2347;">
   <h1 style="margin:0 0 12px 0;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.25;color:#0E2347;">Unlock your new Premium practice</h1>
   <p style="margin:0 0 20px 0;font-size:16px;line-height:1.55;">Here is your link to unlock the new Premium Cambridge practice on this browser. <strong>You do not pay again.</strong></p>
   <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 20px 0;"><tr><td style="background:#0E2347;border-radius:8px;"><a href="${L}" style="display:inline-block;padding:14px 26px;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:bold;color:#FFF6DD;text-decoration:none;border:2px solid #F5B531;border-radius:8px;">Open my access link</a></td></tr></table>
   <p style="margin:0 0 16px 0;font-size:14px;line-height:1.55;color:#33405F;">It works <strong>once</strong> and expires in <strong>${minutes} minutes</strong>. Open it on the browser or computer you want to unlock, then press <em>Unlock Premium</em> on the page.</p>
   <p style="margin:0 0 6px 0;font-size:13px;line-height:1.5;color:#33405F;">Button not working? Copy this address into your browser:</p>
   <p style="margin:0 0 20px 0;font-size:12px;line-height:1.5;word-break:break-all;color:#0E2347;">${L}</p>
   <p style="margin:0 0 6px 0;font-size:13px;line-height:1.55;color:#33405F;"><strong>Expired or already used?</strong> Ask for a new link at <a href="${S}/premium/" style="color:#8F5200;">${S}/premium/</a> with the email address you bought with.</p>
   <p style="margin:0;font-size:13px;line-height:1.55;color:#33405F;">Did not ask for this? Ignore this email. The link cannot be used without it, and nothing has changed.</p>
  </td></tr>
  <tr><td style="padding:14px 6px 0 6px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#B9C6E4;">WaffleBrain: free speaking prompts for English teachers. <a href="${S}" style="color:#F5B531;">${S.replace(/^https?:\/\//, '')}</a></td></tr>
 </table>
</td></tr></table></body></html>`;
  return { subject, text, html };
}
module.exports = { restoreEmail, esc };
