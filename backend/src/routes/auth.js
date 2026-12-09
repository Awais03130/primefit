import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { z } from 'zod';
import { User, Profile } from '../models/index.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { authLimiter, validate } from '../middleware/common.js';
import { asyncHandler, HttpError } from '../utils/http.js';
import { sendTemplate } from '../services/mailer.js';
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

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  phone: z.string().trim().max(20).optional(),
});

router.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email, password, phone } = req.body;
    if (await User.exists({ email })) throw new HttpError(409, 'An account with this email already exists');
    const user = await User.create({
      name,
      email,
      phone,
      role: 'member',
      passwordHash: await bcrypt.hash(password, 10),
      memberCode: await nextMemberCode(),
    });
    await Profile.create({ userId: user._id });
    sendTemplate('welcome', user, user.name).catch(() => {});
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  }),
);

const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) });

router.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ email: req.body.email }).select('+passwordHash');
    const ok = user && (await bcrypt.compare(req.body.password, user.passwordHash));
    if (!ok) throw new HttpError(401, 'Email or password is incorrect');
    res.json({ token: signToken(user), user: publicUser(user) });
  }),
);

router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

router.post(
  '/forgot-password',
  authLimiter,
  validate(z.object({ email: z.string().trim().toLowerCase().email() })),
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ email: req.body.email });
    if (user) {
      const raw = crypto.randomBytes(32).toString('hex');
      user.resetTokenHash = crypto.createHash('sha256').update(raw).digest('hex');
      user.resetTokenExpires = new Date(Date.now() + 30 * 60 * 1000);
      await user.save();
      const url = `${env.frontendUrl.split(',')[0]}/reset-password?token=${raw}`;
      sendTemplate('passwordReset', user, user.name, url).catch(() => {});
    }
    // Same answer either way so emails cannot be discovered.
    res.json({ message: 'If that email has an account, a reset link is on its way.' });
  }),
);

router.post(
  '/reset-password',
  authLimiter,
  validate(z.object({ token: z.string().min(20), password: z.string().min(8, 'Password must be at least 8 characters') })),
  asyncHandler(async (req, res) => {
    const hash = crypto.createHash('sha256').update(req.body.token).digest('hex');
    const user = await User.findOne({ resetTokenHash: hash, resetTokenExpires: { $gt: new Date() } }).select('+resetTokenHash +resetTokenExpires');
    if (!user) throw new HttpError(400, 'This reset link is invalid or has expired. Request a new one.');
    user.passwordHash = await bcrypt.hash(req.body.password, 10);
    user.resetTokenHash = undefined;
    user.resetTokenExpires = undefined;
    await user.save();
    res.json({ message: 'Password updated. You can sign in now.' });
  }),
);

export default router;
