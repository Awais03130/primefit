// Email goes out through Gmail SMTP with an app password (GMAIL_USER and GMAIL_APP_PASSWORD).
// Every email shares one layout that matches the app: blue header, Gymly in a lavender
// bubble, a white card and a blue pill button. Images are served from the website.
import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { EmailLog } from '../models/index.js';

const site = () => env.frontendUrl.split(',')[0].replace(/\/$/, '');
const FONT = "Arial,Helvetica,sans-serif";
const DISPLAY = "'Bricolage Grotesque','Helvetica Neue',Arial,Helvetica,sans-serif";

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || 'there';

/** A soft grey box for a coach note, a reason or a short list. */
export function box(label, html) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0 0"><tr><td style="background:#F5F6F2;border-radius:16px;padding:14px 18px;font-family:${FONT};font-size:15px;line-height:1.55;color:#3A3D4A">${label ? `<span style="display:block;font-size:12.5px;font-weight:700;color:#2238FF;margin:0 0 4px">${escapeHtml(label)}</span>` : ''}${html}</td></tr></table>`;
}

/** Numbered steps, like the sign-up timeline in the app. */
export function steps(items) {
  const rows = items
    .map(
      (t, i) => `<tr><td width="34" style="width:34px;vertical-align:top;padding:0 0 12px"><span style="display:inline-block;width:26px;height:26px;line-height:26px;border-radius:13px;background:#2238FF;color:#FFFFFF;font-family:${FONT};font-size:13px;font-weight:700;text-align:center">${i + 1}</span></td><td style="vertical-align:top;padding:3px 0 12px;font-family:${FONT};font-size:15.5px;line-height:1.5;color:#3A3D4A">${t}</td></tr>`,
    )
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 0">${rows}</table>`;
}

/**
 * The shared email frame.
 * pose: which Gymly picture sits next to the bubble (avatar, welcome, cheer, clipboard, phone, meal, lift)
 * say: what Gymly says in the lavender bubble
 */
export function layout({ preheader = '', pose = 'avatar', say, title, body, cta, note }) {
  const base = site();
  const bubble = say
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="64" style="width:64px;vertical-align:top"><img src="${base}/email/gymly-${pose}.png" width="64" height="64" alt="Gymly" style="display:block;border:0;width:64px;height:64px"></td>
<td style="vertical-align:top;padding-left:10px"><div class="say" style="background:#EAEEFF;border-radius:18px;padding:12px 16px;font-family:${DISPLAY};font-size:16.5px;line-height:1.4;font-weight:700;color:#14161F"><span style="display:block;font-family:${FONT};font-size:12px;font-weight:700;color:#2238FF;margin:0 0 3px">Gymly, your gym buddy</span>${escapeHtml(say)}</div></td>
</tr></table>`
    : '';
  const button = cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="btn" style="margin:26px 0 0"><tr><td style="border-radius:999px;background:#2238FF"><a href="${escapeHtml(cta.url)}" style="display:inline-block;padding:14px 28px;font-family:${FONT};font-size:16px;font-weight:700;line-height:1.2;color:#FFFFFF;text-decoration:none;border-radius:999px">${escapeHtml(cta.label)}</a></td></tr></table>`
    : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>${escapeHtml(title)}</title>
<style>
@media (max-width:620px){.px{padding-left:20px!important;padding-right:20px!important}.h1{font-size:24px!important}.btn{width:100%!important}.btn a{display:block!important;text-align:center!important}.say{font-size:15.5px!important}.code{font-size:32px!important;letter-spacing:7px!important;padding-left:7px!important}}
</style></head>
<body style="margin:0;padding:0;background:#F5F6F2;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F5F6F2"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px">
<tr><td class="px" style="background:#2238FF;border-radius:22px 22px 0 0;padding:18px 28px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="vertical-align:middle"><img src="${base}/email/logo-mark.png" width="34" height="34" alt="" style="display:block;border:0;width:34px;height:34px"></td>
<td style="vertical-align:middle;padding-left:10px;font-family:${DISPLAY};font-size:21px;font-weight:800;letter-spacing:-0.5px;color:#FFFFFF">MyPrimeFit</td>
</tr></table></td></tr>
<tr><td class="px" style="background:#FFFFFF;border:1px solid #E4E5E0;border-top:0;border-radius:0 0 22px 22px;padding:28px 28px 32px">
${bubble}
<h1 class="h1" style="margin:${say ? '24px' : '0'} 0 10px;font-family:${DISPLAY};font-size:28px;line-height:1.15;font-weight:800;letter-spacing:-0.6px;color:#14161F">${escapeHtml(title)}</h1>
<div style="font-family:${FONT};font-size:16px;line-height:1.6;color:#3A3D4A">${body}</div>
${button}
${note ? `<p style="margin:22px 0 0;font-family:${FONT};font-size:13.5px;line-height:1.55;color:#5E616C">${note}</p>` : ''}
</td></tr>
<tr><td class="px" style="padding:20px 28px 8px;font-family:${FONT};font-size:12.5px;line-height:1.6;color:#5E616C;text-align:center">You get this email because you have a MyPrimeFit account at your gym. Questions? Just reply to this email.<br><a href="${base}" style="color:#2238FF;text-decoration:none;font-weight:700">myprimefit.online</a></td></tr>
</table></td></tr></table></body></html>`;
}

/** Plain-text copy of an email, for clients that do not show HTML. */
export function toText(html) {
  return String(html)
    .replace(/<head[\s\S]*?<\/head>/i, '')
    .replace(/<div style="display:none[\s\S]*?<\/div>/i, '')
    .replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, '$2: $1')
    .replace(/<\/span>/gi, ': ')
    .replace(/<\/td>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|h1|tr|div)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n\s*\n+/g, '\n\n')
    .trim();
}

export const templates = {
  welcome: (name) => ({
    subject: 'Welcome to MyPrimeFit',
    html: layout({
      preheader: 'Your account is ready. Two minutes of setup and your coach can start on your plan.',
      pose: 'welcome',
      say: 'Hi, I’m Gymly! I’ll guide you through every step.',
      title: `Welcome, ${firstName(name)}`,
      body: `<p style="margin:0">Your MyPrimeFit account is ready. Set up your plan in about two minutes and your coach takes it from there.</p>${steps([
        'Tell me your goal, weight, training days and weekly food budget.',
        'Your coach checks and approves your diet and workout plan.',
        'Show your QR code at the front desk and log your meals and sets.',
      ])}`,
      cta: { label: 'Set up my plan', url: `${site()}/app/start` },
    }),
  }),
  planApproved: (name, kind, note) => ({
    subject: `Your ${kind} plan is approved`,
    html: layout({
      preheader: `Your coach approved your ${kind} plan. It is ready in the app.`,
      pose: 'cheer',
      say: `Your coach just approved your ${kind} plan. Let’s go!`,
      title: `Your ${kind} plan is ready, ${firstName(name)}`,
      body: `<p style="margin:0">${kind === 'diet' ? 'Your seven-day meal plan is ready, with every number taken from the gym’s food list.' : 'Your workout split is ready. Log your sets and I’ll tell you when to add weight.'}</p>${note ? box('Note from your coach', escapeHtml(note)) : ''}`,
      cta: { label: `Open my ${kind} plan`, url: `${site()}/app/${kind === 'diet' ? 'diet' : 'workout'}` },
    }),
  }),
  planRejected: (name, kind, reason) => ({
    subject: `Your ${kind} plan needs changes`,
    html: layout({
      preheader: `Your coach asked for changes to your ${kind} plan.`,
      pose: 'clipboard',
      say: 'Your coach wants a few changes first. Nothing to worry about.',
      title: `Your ${kind} plan needs changes`,
      body: `<p style="margin:0">Hi ${escapeHtml(firstName(name))}, your coach did not approve this ${kind} plan yet.</p>${box('Reason', escapeHtml(reason))}<p style="margin:18px 0 0">Update your profile if anything has changed, then ask for a new plan.</p>`,
      cta: { label: 'Open MyPrimeFit', url: `${site()}/app` },
    }),
  }),
  signupCode: (name, code, minutes) => ({
    subject: `${code} is your MyPrimeFit code`,
    html: layout({
      preheader: `Enter ${code} to confirm your email. It works for ${minutes} minutes.`,
      pose: 'welcome',
      say: 'Almost there! Type this code and your account is ready.',
      title: 'Confirm your email',
      body: `<p style="margin:0">Hi ${escapeHtml(firstName(name))}, enter this code on the sign-up screen to confirm that this email is yours.</p>${codeBlock(code, minutes)}`,
      note: 'If you did not create a MyPrimeFit account, you can ignore this email. Nothing happens without the code.',
    }),
  }),
  loginCode: (name, code, minutes, device) => ({
    subject: `${code} is your MyPrimeFit sign-in code`,
    html: layout({
      preheader: `Someone is signing in on ${device}. Enter ${code} if it was you.`,
      pose: 'phone',
      say: 'New browser? I just want to check it’s really you.',
      title: 'Confirm it’s you',
      body: `<p style="margin:0">Hi ${escapeHtml(firstName(name))}, your password was just used to sign in on a browser we have not seen before.</p>${box('Signing in on', escapeHtml(device))}${codeBlock(code, minutes)}<p style="margin:18px 0 0">After you enter it, this browser is remembered and will not ask again.</p>`,
      note: `Not you? Your password may be known to someone else. <a href="${site()}/forgot-password" style="color:#2238FF;font-weight:700;text-decoration:none">Change your password</a> now.`,
    }),
  }),
  resetCode: (name, code, minutes) => ({
    subject: `${code} is your MyPrimeFit reset code`,
    html: layout({
      preheader: `Enter ${code} to set a new password. It works for ${minutes} minutes.`,
      pose: 'phone',
      say: 'Locked out? No problem, this takes a minute.',
      title: 'Reset your password',
      body: `<p style="margin:0">Hi ${escapeHtml(firstName(name))}, enter this code on the reset screen, then pick a new password.</p>${codeBlock(code, minutes)}`,
      note: 'If you did not ask for this, you can ignore this email. Your password stays the same.',
    }),
  }),
};

/** The 6-digit code, large and easy to copy, with how long it works. */
function codeBlock(code, minutes) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 0"><tr><td align="center" style="background:#EAEEFF;border-radius:18px;padding:20px 12px 16px">
<div class="code" style="font-family:${DISPLAY};font-size:38px;line-height:1.1;font-weight:800;letter-spacing:10px;color:#14161F;padding-left:10px">${escapeHtml(code)}</div>
<div style="margin:8px 0 0;font-family:${FONT};font-size:13.5px;color:#3A3D4A">Works for ${minutes} minutes. Never share it with anyone.</div>
</td></tr></table>`;
}

let transporter;
function transport() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.mail.host,
      port: env.mail.port,
      secure: env.mail.secure,
      auth: { user: env.mail.user, pass: env.mail.appPassword },
      connectionTimeout: 15000,
      greetingTimeout: 10000,
      socketTimeout: 20000,
    });
  }
  return transporter;
}

// Demo accounts use the reserved .demo domain, which has no inboxes.
export const isDemoAddress = (to) => /\.demo$/i.test(String(to || '').trim());

export const mailConfigured = () => Boolean(env.mail.user && env.mail.appPassword);

// via: who asked for the email ('n8n' when a workflow composed it). Everything goes out
// through the gym's Gmail login set on the API.
export async function sendEmail({ to, toName, type, subject, html, replyTo, via = 'backend' }) {
  if (!env.mail.user || !env.mail.appPassword) {
    await EmailLog.create({ to, type, via, status: 'skipped', error: 'Gmail is not configured' });
    return { status: 'skipped', reason: 'not-configured', error: 'Gmail is not configured on the API' };
  }
  if (isDemoAddress(to)) {
    await EmailLog.create({ to, type, via, status: 'skipped', error: 'Demo address, no inbox' });
    return { status: 'skipped', reason: 'demo' };
  }
  try {
    await transport().sendMail({
      from: { name: env.mail.fromName, address: env.mail.user },
      to: toName ? { name: toName, address: to } : to,
      ...(replyTo ? { replyTo } : {}),
      subject,
      html,
      text: toText(html),
    });
    await EmailLog.create({ to, type, via, status: 'sent' });
    return { status: 'sent' };
  } catch (e) {
    await EmailLog.create({ to, type, via, status: 'failed', error: String(e.message).slice(0, 300) });
    console.error('[mail] failed', type, e.message);
    return { status: 'failed', error: e.message };
  }
}

export function sendTemplate(type, user, ...args) {
  const t = templates[type](...args);
  return sendEmail({ to: user.email, toName: user.name, type, subject: t.subject, html: t.html });
}
