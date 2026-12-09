// Email goes through Brevo's HTTP API, not SMTP: Render's free web services block outbound
// SMTP ports, so Nodemailer over SMTP would time out in production.
import { env } from '../config/env.js';
import { EmailLog } from '../models/index.js';

const BRAND = '#1C2127';
const ACCENT = '#F2B705';

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export function layout(title, bodyHtml, cta) {
  const button = cta
    ? `<p style="margin:28px 0 0"><a href="${escapeHtml(cta.url)}" style="background:${ACCENT};color:${BRAND};text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px;display:inline-block">${escapeHtml(cta.label)}</a></p>`
    : '';
  return `<!doctype html><html><body style="margin:0;background:#EEF0EC;font-family:Arial,Helvetica,sans-serif;color:${BRAND}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:${BRAND};padding:18px 24px;color:#ffffff;font-size:20px;font-weight:700">PrimeFit</td></tr>
<tr><td style="padding:28px 24px;font-size:16px;line-height:1.55">
<h1 style="font-size:22px;margin:0 0 12px">${escapeHtml(title)}</h1>${bodyHtml}${button}
</td></tr>
<tr><td style="padding:16px 24px;font-size:12px;color:#5B6670;border-top:1px solid #E3E6E1">You get this email because you are a PrimeFit member at your gym.</td></tr>
</table></td></tr></table></body></html>`;
}

export const templates = {
  welcome: (name) => ({
    subject: 'Welcome to PrimeFit',
    html: layout(
      `Welcome, ${name}`,
      `<p>Your account is ready. Complete your profile so your coach can prepare your diet and workout plan.</p>`,
      { label: 'Complete your profile', url: `${env.frontendUrl.split(',')[0]}/app/profile` },
    ),
  }),
  planApproved: (name, kind, note) => ({
    subject: `Your ${kind} plan is approved`,
    html: layout(
      `Your ${kind} plan is ready`,
      `<p>Hi ${escapeHtml(name)}, your coach approved your ${kind} plan.</p>${note ? `<p><b>Coach note:</b> ${escapeHtml(note)}</p>` : ''}<p style="font-size:13px;color:#5B6670">This plan is a general guide approved by your coach. It is not medical advice.</p>`,
      { label: `Open my ${kind} plan`, url: `${env.frontendUrl.split(',')[0]}/app/${kind === 'diet' ? 'diet' : 'workout'}` },
    ),
  }),
  planRejected: (name, kind, reason) => ({
    subject: `Your ${kind} plan needs changes`,
    html: layout(
      `Your ${kind} plan was not approved`,
      `<p>Hi ${escapeHtml(name)}, your coach did not approve this ${kind} plan.</p><p><b>Reason:</b> ${escapeHtml(reason)}</p><p>Update your profile if needed and request a new plan.</p>`,
      { label: 'Open PrimeFit', url: `${env.frontendUrl.split(',')[0]}/app` },
    ),
  }),
  passwordReset: (name, url) => ({
    subject: 'Reset your PrimeFit password',
    html: layout(
      'Reset your password',
      `<p>Hi ${escapeHtml(name)}, use the button below to set a new password. The link expires in 30 minutes.</p><p>If you did not ask for this, ignore this email.</p>`,
      { label: 'Set a new password', url },
    ),
  }),
};

export async function sendEmail({ to, toName, type, subject, html }) {
  if (!env.brevo.apiKey || !env.brevo.from) {
    await EmailLog.create({ to, type, status: 'skipped', error: 'Brevo is not configured' });
    return { status: 'skipped' };
  }
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': env.brevo.apiKey, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { email: env.brevo.from, name: env.brevo.fromName },
        to: [{ email: to, ...(toName ? { name: toName } : {}) }],
        subject,
        htmlContent: html,
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Brevo ${res.status}: ${body.slice(0, 200)}`);
    }
    await EmailLog.create({ to, type, status: 'sent' });
    return { status: 'sent' };
  } catch (e) {
    await EmailLog.create({ to, type, status: 'failed', error: e.message });
    console.error('[mail] failed', type, e.message);
    return { status: 'failed', error: e.message };
  }
}

export function sendTemplate(type, user, ...args) {
  const t = templates[type](...args);
  return sendEmail({ to: user.email, toName: user.name, type, subject: t.subject, html: t.html });
}
