import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User, Profile } from '../models/index.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { authLimiter, codeLimiter, validate } from '../middleware/common.js';
import { asyncHandler, HttpError, serviceError } from '../utils/http.js';
import { isDemoAddress, mailConfigured, sendTemplate } from '../services/mailer.js';
import {
  deviceLabel,
  isTrustedDevice,
  readChallenge,
  readResetToken,
  sendCode,
  signChallenge,
  signResetToken,
  trustDevice,
  useCode,
} from '../services/authCodes.js';
import { env } from '../config/env.js';

const router = Router();

export function publicUser(u) {
  return {
    _id: u._id,
    name: u.name,
    email: u.email,
    role: u.role,
    phone: u.phone,
    memberCode: u.memberCode,
    coachId: u.coachId,
    isDemo: u.isDemo,
    createdAt: u.createdAt,
  };
}

export async function nextMemberCode() {
  const count = await User.countDocuments({ role: 'member' });
  let n = count + 1001;
  // eslint-disable-next-line no-await-in-loop
  while (await User.exists({ memberCode: `PF-${n}` })) n += 1;
  return `PF-${n}`;
}

// Demo accounts live on the .demo domain, which has no inboxes, so they never get codes.
const isDemoUser = (u) => Boolean(u?.isDemo) || isDemoAddress(u?.email);
const ua = (req) => req.get('user-agent') || '';
const code = z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code from the email');
const password = z.string().min(8, 'Password must be at least 8 characters').max(128);

/** Answer for "check your email": the next screen needs the challenge to send the code back. */
function needsCode(res, user, kind, retryIn) {
  return res.json({
    needsCode: true,
    kind,
    email: user.email,
    challenge: signChallenge({ userId: user._id, purpose: kind }),
    retryIn,
  });
}

function session(res, user, extra = {}) {
  return res.json({ token: signToken(user), user: publicUser(user), ...extra });
}

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password,
  phone: z.string().trim().max(20).optional(),
});

// Step 1 of sign-up: save the account as unconfirmed and email a code.
router.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email, phone } = req.body;
    if (isDemoAddress(email)) throw new HttpError(400, 'email: Use a real email address. We send a code to it.');
    let user = await User.findOne({ email });
    if (user && user.emailVerified !== false) throw new HttpError(409, 'An account with this email already exists. Sign in instead.');
    const passwordHash = await bcrypt.hash(req.body.password, 10);
    if (user) {
      // Signed up before but never confirmed: take the new details and send a fresh code.
      user.set({ name, phone, passwordHash });
      await user.save();
      if (!(await Profile.exists({ userId: user._id }))) await Profile.create({ userId: user._id });
    } else {
      user = await User.create({ name, email, phone, role: 'member', passwordHash, emailVerified: false, memberCode: await nextMemberCode() });
      await Profile.create({ userId: user._id });
    }
    const { retryIn } = await sendCode(user, 'signup');
    return needsCode(res, user, 'signup', retryIn);
  }),
);

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
  deviceToken: z.string().max(200).optional(),
});

// Password first. A browser that has not passed an email code before also needs a code.
router.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ email: req.body.email }).select('+passwordHash');
    const ok = user && (await bcrypt.compare(req.body.password, user.passwordHash));
    if (!ok) throw new HttpError(401, 'Email or password is incorrect');
    if (user.emailVerified === false) {
      const { retryIn } = await sendCode(user, 'signup');
      return needsCode(res, user, 'signup', retryIn);
    }
    if (isDemoUser(user) || (await isTrustedDevice(user._id, req.body.deviceToken))) return session(res, user);
    const { retryIn } = await sendCode(user, 'login', { device: deviceLabel(ua(req)) });
    return needsCode(res, user, 'login', retryIn);
  }),
);

// Step 2 of sign-up and of a new-browser sign-in: the code from the email.
router.post(
  '/verify-code',
  codeLimiter,
  validate(z.object({ challenge: z.string().min(20), code })),
  asyncHandler(async (req, res) => {
    const c = readChallenge(req.body.challenge);
    if (c.kind === 'reset') throw new HttpError(400, 'Use the password reset screen for this code.');
    await useCode(c.sub, c.kind, req.body.code);
    const user = await User.findById(c.sub);
    if (!user) throw new HttpError(400, 'This account no longer exists.');
    if (c.kind === 'signup' && user.emailVerified === false) {
      user.emailVerified = true;
      await user.save();
      sendTemplate('welcome', user, user.name).catch(() => {});
    }
    const deviceToken = await trustDevice(user._id, ua(req));
    return session(res, user, { deviceToken });
  }),
);

router.post(
  '/resend-code',
  codeLimiter,
  validate(z.object({ challenge: z.string().min(20) })),
  asyncHandler(async (req, res) => {
    const c = readChallenge(req.body.challenge);
    if (c.kind === 'reset') {
      // Same answer whether or not the email has an account.
      const user = await User.findOne({ email: c.email });
      if (!user || isDemoUser(user)) return res.json({ retryIn: 60 });
      const { retryIn } = await sendCode(user, 'reset');
      return res.json({ retryIn });
    }
    const user = await User.findById(c.sub);
    if (!user) throw new HttpError(400, 'This account no longer exists.');
    const { retryIn } = await sendCode(user, c.kind, { device: deviceLabel(ua(req)), strict: true });
    return res.json({ retryIn });
  }),
);

router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

// Password reset, step 1: email a code. Same answer whether or not the email has an account.
router.post(
  '/forgot-password',
  authLimiter,
  validate(z.object({ email: z.string().trim().toLowerCase().email() })),
  asyncHandler(async (req, res) => {
    const { email } = req.body;
    if (!mailConfigured() && env.nodeEnv === 'production') {
      throw serviceError(503, 'Email is not set up on the server yet, so no code can be sent. Ask the gym to try again later.');
    }
    const user = await User.findOne({ email });
    let retryIn = 60;
    if (user && !isDemoUser(user)) {
      try {
        ({ retryIn } = await sendCode(user, 'reset'));
      } catch (e) {
        if (e.status !== 429) throw e;
      }
    }
    return res.json({ email, challenge: signChallenge({ email, purpose: 'reset' }), retryIn });
  }),
);

// Step 2: check the code, then allow one password change.
router.post(
  '/reset-password/verify',
  codeLimiter,
  validate(z.object({ challenge: z.string().min(20), code })),
  asyncHandler(async (req, res) => {
    const c = readChallenge(req.body.challenge);
    if (c.kind !== 'reset') throw new HttpError(400, 'This step has timed out. Start again.');
    const user = await User.findOne({ email: c.email }).select('+passwordHash');
    await useCode(user?._id, 'reset', req.body.code);
    if (user.emailVerified === false) {
      user.emailVerified = true;
      await user.save();
    }
    return res.json({ resetToken: signResetToken(user) });
  }),
);

// Step 3: the new password. Signs this browser in and forgets every other trusted browser.
router.post(
  '/reset-password',
  authLimiter,
  validate(z.object({ resetToken: z.string().min(20), password })),
  asyncHandler(async (req, res) => {
    const user = await readResetToken(req.body.resetToken);
    user.passwordHash = await bcrypt.hash(req.body.password, 10);
    await user.save();
    const deviceToken = await trustDevice(user._id, ua(req), { only: true });
    return session(res, user, { deviceToken, message: 'Password updated.' });
  }),
);

export default router;
