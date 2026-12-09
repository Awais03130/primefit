// Email codes (sign-up, sign-in on a new browser, password reset) and trusted browsers.
// Codes are 6 random digits, work for 10 minutes and allow 5 wrong tries. Only an HMAC of
// each code is stored, and only a SHA-256 hash of each trusted-browser token.
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AUTH_CODES } from '../config/rules.js';
import { AuthCode, User } from '../models/index.js';
import { HttpError, serviceError } from '../utils/http.js';
import { mailConfigured, sendTemplate } from './mailer.js';

const TEMPLATE = { signup: 'signupCode', login: 'loginCode', reset: 'resetCode' };
const MINUTE = 60 * 1000;

const hmac = (value) => crypto.createHmac('sha256', env.jwtSecret).update(value).digest('hex');
const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const codeHash = (userId, purpose, code) => hmac(`${userId}:${purpose}:${code}`);

function sameHex(a, b) {
  const x = Buffer.from(String(a), 'hex');
  const y = Buffer.from(String(b), 'hex');
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
}

function newCode() {
  const max = 10 ** AUTH_CODES.length;
  return String(crypto.randomInt(0, max)).padStart(AUTH_CODES.length, '0');
}

/** Seconds until another code may be sent, or 0. */
export function waitSeconds(doc, now = Date.now()) {
  if (!doc) return 0;
  const left = doc.sentAt.getTime() + AUTH_CODES.resendAfterSeconds * 1000 - now;
  return left > 0 ? Math.ceil(left / 1000) : 0;
}

/**
 * Create a code for this user and purpose and email it.
 * If a code went out less than a minute ago, nothing is sent and the wait is returned,
 * unless `strict` is set (the resend button), which answers 429 instead.
 */
export async function sendCode(user, purpose, { device, strict = false } = {}) {
  const now = Date.now();
  const existing = await AuthCode.findOne({ userId: user._id, purpose });
  const wait = waitSeconds(existing, now);
  if (wait > 0) {
    if (strict) throw new HttpError(429, `Wait ${wait} seconds before asking for a new code.`, { retryIn: wait });
    return { retryIn: wait };
  }
  let sendsThisHour = 1;
  let hourStartedAt = new Date(now);
  if (existing && now - existing.hourStartedAt.getTime() < 60 * MINUTE) {
    if (existing.sendsThisHour >= AUTH_CODES.maxSendsPerHour) {
      throw new HttpError(429, 'Too many codes were sent to this email. Wait an hour and try again.');
    }
    sendsThisHour = existing.sendsThisHour + 1;
    hourStartedAt = existing.hourStartedAt;
  }
  if (!mailConfigured() && env.nodeEnv === 'production') {
    throw serviceError(503, 'Email is not set up on the server yet, so no code can be sent. Ask the gym to try again later.');
  }

  const code = newCode();
  await AuthCode.findOneAndUpdate(
    { userId: user._id, purpose },
    {
      codeHash: codeHash(user._id, purpose, code),
      attempts: 0,
      expiresAt: new Date(now + AUTH_CODES.validMinutes * MINUTE),
      sentAt: new Date(now),
      sendsThisHour,
      hourStartedAt,
    },
    { upsert: true, setDefaultsOnInsert: true },
  );

  const args = purpose === 'login' ? [user.name, code, AUTH_CODES.validMinutes, device || 'a new browser'] : [user.name, code, AUTH_CODES.validMinutes];
  const result = await sendTemplate(TEMPLATE[purpose], user, ...args);
  if (result.status === 'failed') {
    await AuthCode.deleteOne({ userId: user._id, purpose });
    throw serviceError(502, 'We could not send the email just now. Try again in a minute.');
  }
  if (result.status === 'skipped' && env.nodeEnv !== 'production') {
    // Local development without Gmail: print the code so the flow can still be tested.
    console.log(`[dev] ${purpose} code for ${user.email}: ${code}`);
  }
  return { retryIn: AUTH_CODES.resendAfterSeconds };
}

/** Check a code. Throws a clear 400 when it is wrong, used up or expired; deletes it on success. */
export async function useCode(userId, purpose, code) {
  const doc = userId ? await AuthCode.findOne({ userId, purpose }) : null;
  if (!doc || doc.expiresAt.getTime() < Date.now()) {
    throw new HttpError(400, 'This code has expired or was already used. Ask for a new one.');
  }
  if (doc.attempts >= AUTH_CODES.maxWrongTries) {
    await doc.deleteOne();
    throw new HttpError(400, 'Too many wrong tries. Ask for a new code.');
  }
  if (!sameHex(doc.codeHash, codeHash(userId, purpose, String(code)))) {
    doc.attempts += 1;
    const left = AUTH_CODES.maxWrongTries - doc.attempts;
    if (left <= 0) {
      await doc.deleteOne();
      throw new HttpError(400, 'That code is not right, and it is now used up. Ask for a new code.');
    }
    await doc.save();
    throw new HttpError(400, `That code is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.`);
  }
  await doc.deleteOne();
}

// ---------- Short-lived signed tokens between the steps of a flow ----------

const CHALLENGE_MINUTES = 30;

/** Proof that step one passed (password checked, or account created). Never a session token. */
export function signChallenge({ userId, email, purpose }) {
  return jwt.sign({ purpose: 'challenge', kind: purpose, sub: userId ? String(userId) : undefined, email }, env.jwtSecret, {
    expiresIn: `${CHALLENGE_MINUTES}m`,
  });
}

export function readChallenge(token) {
  try {
    const p = jwt.verify(token, env.jwtSecret);
    if (p.purpose !== 'challenge' || !['signup', 'login', 'reset'].includes(p.kind)) throw new Error('wrong token');
    return p;
  } catch {
    throw new HttpError(400, 'This step has timed out. Start again.');
  }
}

/** After a reset code passes: allows one password change within 15 minutes. */
export function signResetToken(user) {
  return jwt.sign({ purpose: 'reset', sub: String(user._id), pv: sha256(user.passwordHash).slice(0, 16) }, env.jwtSecret, { expiresIn: '15m' });
}

export async function readResetToken(token) {
  let p;
  try {
    p = jwt.verify(token, env.jwtSecret);
  } catch {
    p = null;
  }
  if (!p || p.purpose !== 'reset') throw new HttpError(400, 'This reset has timed out. Start again.');
  const user = await User.findById(p.sub).select('+passwordHash +trustedDevices');
  // The token stops working once the password has changed, so it can be used only once.
  if (!user || sha256(user.passwordHash).slice(0, 16) !== p.pv) throw new HttpError(400, 'This reset was already used. Start again.');
  return user;
}

// ---------- Trusted browsers ----------

/** Short, readable name for a browser, from its user agent. */
export function deviceLabel(ua = '') {
  const s = String(ua);
  const browser = /Edg\//.test(s)
    ? 'Edge'
    : /OPR\/|Opera/.test(s)
      ? 'Opera'
      : /SamsungBrowser/.test(s)
        ? 'Samsung Internet'
        : /Firefox\//.test(s)
          ? 'Firefox'
          : /Chrome\/|CriOS/.test(s)
            ? 'Chrome'
            : /Safari\//.test(s)
              ? 'Safari'
              : 'a browser';
  const os = /iPhone|iPad|iPod/.test(s)
    ? 'iPhone or iPad'
    : /Android/.test(s)
      ? 'Android'
      : /Windows/.test(s)
        ? 'Windows'
        : /Mac OS X|Macintosh/.test(s)
          ? 'Mac'
          : /Linux/.test(s)
            ? 'Linux'
            : '';
  return os ? `${browser} on ${os}` : browser;
}

const fresh = (d, now) => d?.hash && d.lastUsedAt && now - new Date(d.lastUsedAt).getTime() < AUTH_CODES.trustedDeviceDays * 24 * 60 * MINUTE;

/** True when this browser's token matches one the user already confirmed. Updates its last use. */
export async function isTrustedDevice(userId, token) {
  if (!token || typeof token !== 'string' || token.length < 20) return false;
  const user = await User.findById(userId).select('+trustedDevices');
  const now = Date.now();
  const hash = sha256(token);
  const match = (user?.trustedDevices || []).find((d) => fresh(d, now) && sameHex(d.hash, hash));
  if (!match) return false;
  await User.updateOne({ _id: userId, 'trustedDevices.hash': hash }, { $set: { 'trustedDevices.$.lastUsedAt': new Date(now) } });
  return true;
}

/**
 * Remember this browser and return its new token (kept by the browser, never on the server).
 * `only` forgets every other browser, used after a password reset.
 */
export async function trustDevice(userId, ua, { only = false } = {}) {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = new Date();
  const user = await User.findById(userId).select('+trustedDevices');
  const keep = only ? [] : (user?.trustedDevices || []).filter((d) => fresh(d, now.getTime()));
  keep.sort((a, b) => new Date(b.lastUsedAt) - new Date(a.lastUsedAt));
  const list = [{ hash: sha256(token), label: deviceLabel(ua), createdAt: now, lastUsedAt: now }, ...keep].slice(0, AUTH_CODES.maxTrustedDevices);
  await User.updateOne({ _id: userId }, { $set: { trustedDevices: list } });
  return token;
}
