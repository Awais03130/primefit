import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import mongoose from 'mongoose';
import { User, Profile, RiskScore, WeightEntry, DietPlan, WorkoutPlan } from '../models/index.js';
import { requireAuth, requireRole, assertMemberAccess } from '../middleware/auth.js';
import { validate, validId } from '../middleware/common.js';
import { asyncHandler, HttpError, pageParams, escapeRegex } from '../utils/http.js';
import { publicUser, nextMemberCode } from './auth.js';
import { currentMembership } from '../services/membership.js';
import { karachiDay, lastNDays } from '../utils/time.js';
import { Attendance, MealLog } from '../models/index.js';
import { addDays } from '../utils/time.js';

const router = Router();
router.use(requireAuth);

const createSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['member', 'coach', 'owner']),
  phone: z.string().trim().max(20).optional(),
  coachId: z.string().optional(),
});

router.post(
  '/users',
  requireRole('owner'),
  validate(createSchema),
  asyncHandler(async (req, res) => {
    const { name, email, password, role, phone, coachId } = req.body;
    if (await User.exists({ email })) throw new HttpError(409, 'An account with this email already exists');
    if (coachId && !(await User.exists({ _id: coachId, role: 'coach' }))) throw new HttpError(400, 'Coach not found');
    const user = await User.create({
      name,
      email,
      phone,
      role,
      passwordHash: await bcrypt.hash(password, 10),
      ...(role === 'member' ? { memberCode: await nextMemberCode(), coachId: coachId || undefined } : {}),
    });
    if (role === 'member') await Profile.create({ userId: user._id });
    res.status(201).json({ user: publicUser(user) });
  }),
);

router.get(
  '/users',
  requireRole('owner'),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = pageParams(req.query);
    const filter = {};
    if (req.query.role) filter.role = req.query.role;
    if (req.query.q) {
      const rx = new RegExp(escapeRegex(req.query.q), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }, { memberCode: rx }];
    }
    const [items, total] = await Promise.all([
      User.find(filter).sort({ role: 1, name: 1 }).skip(skip).limit(limit).populate('coachId', 'name').lean(),
      User.countDocuments(filter),
    ]);
    res.json({ items: items.map((u) => ({ ...publicUser(u), coach: u.coachId ? { _id: u.coachId._id, name: u.coachId.name } : null })), page, limit, total, pages: Math.ceil(total / limit) || 1 });
  }),
);

router.patch(
  '/members/:id/coach',
  requireRole('owner'),
  validId(),
  validate(z.object({ coachId: z.string().nullable() })),
  asyncHandler(async (req, res) => {
    const member = await User.findOne({ _id: req.params.id, role: 'member' });
    if (!member) throw new HttpError(404, 'Member not found');
    if (req.body.coachId) {
      if (!mongoose.isValidObjectId(req.body.coachId) || !(await User.exists({ _id: req.body.coachId, role: 'coach' }))) {
        throw new HttpError(400, 'Coach not found');
      }
      member.coachId = req.body.coachId;
    } else {
      member.coachId = undefined;
    }
    await member.save();
    res.json({ user: publicUser(member) });
  }),
);

// Member list for coaches (assigned only) and owners (everyone), with search used by front-desk check-in.
router.get(
  '/members',
  requireRole('coach', 'owner'),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = pageParams(req.query, { limit: 50, maxLimit: 200 });
    const filter = { role: 'member' };
    if (req.user.role === 'coach' && req.query.scope !== 'desk') filter.coachId = req.user._id;
    if (req.query.q) {
      const rx = new RegExp(escapeRegex(req.query.q), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }, { memberCode: rx }];
    }
    const [items, total] = await Promise.all([
      User.find(filter).sort({ name: 1 }).skip(skip).limit(limit).populate('coachId', 'name').lean(),
      User.countDocuments(filter),
    ]);
    const ids = items.map((u) => u._id);
    const today = karachiDay();
    const [risks, todays] = await Promise.all([
      RiskScore.find({ userId: { $in: ids } }).lean(),
      Attendance.find({ userId: { $in: ids }, date: today }).select('userId').lean(),
    ]);
    const riskBy = new Map(risks.map((r) => [String(r.userId), r]));
    const inToday = new Set(todays.map((a) => String(a.userId)));
    const rows = await Promise.all(
      items.map(async (u) => {
        const m = await currentMembership(u._id, today);
        const r = riskBy.get(String(u._id));
        return {
          ...publicUser(u),
          coach: u.coachId ? { _id: u.coachId._id, name: u.coachId.name } : null,
          membership: m ? { status: m.status, endDate: m.endDate, plan: m.planId?.name } : null,
          risk: r ? { score: r.score, level: r.level } : null,
          checkedInToday: inToday.has(String(u._id)),
        };
      }),
    );
    res.json({ items: rows, page, limit, total, pages: Math.ceil(total / limit) || 1 });
  }),
);

router.get(
  '/members/:id',
  requireRole('coach', 'owner'),
  validId(),
  asyncHandler(async (req, res) => {
    await assertMemberAccess(req.user, req.params.id);
    const user = await User.findOne({ _id: req.params.id, role: 'member' }).populate('coachId', 'name email').lean();
    if (!user) throw new HttpError(404, 'Member not found');
    const today = karachiDay();
    const [profile, weights, risk, membership, dietPlans, workoutPlans, att] = await Promise.all([
      Profile.findOne({ userId: user._id }).lean(),
      WeightEntry.find({ userId: user._id }).sort({ date: 1 }).lean(),
      RiskScore.findOne({ userId: user._id }).lean(),
      currentMembership(user._id, today),
      DietPlan.find({ userId: user._id }).sort({ createdAt: -1 }).limit(5).select('status targets weeklyCostPKR createdAt approvedAt version').lean(),
      WorkoutPlan.find({ userId: user._id }).sort({ createdAt: -1 }).limit(5).select('status template daysPerWeek createdAt approvedAt version').lean(),
      Attendance.find({ userId: user._id, date: { $in: lastNDays(30, today) } }).select('date').lean(),
    ]);
    res.json({
      user: { ...publicUser(user), coach: user.coachId ? { _id: user.coachId._id, name: user.coachId.name } : null },
      profile,
      weights,
      risk,
      membership,
      dietPlans,
      workoutPlans,
      attendance30: att.map((a) => a.date),
    });
  }),
);

// Meal logs of one member for the coach's member detail page.
router.get(
  '/members/:id/meals',
  requireRole('coach', 'owner'),
  validId(),
  asyncHandler(async (req, res) => {
    await assertMemberAccess(req.user, req.params.id);
    const days = Math.min(60, Math.max(1, Number(req.query.days) || 14));
    const today = karachiDay();
    const logs = await MealLog.find({ userId: req.params.id, date: { $gte: addDays(today, -(days - 1)), $lte: today } }).sort({ date: -1, createdAt: -1 }).lean();
    const byDay = new Map();
    for (const l of logs) {
      const d = byDay.get(l.date) || { date: l.date, calories: 0, protein: 0, meals: 0 };
      d.calories += l.totals?.calories || 0;
      d.protein += l.totals?.protein || 0;
      d.meals += 1;
      byDay.set(l.date, d);
    }
    res.json({ logs, days: [...byDay.values()].map((d) => ({ ...d, calories: Math.round(d.calories), protein: Math.round(d.protein) })) });
  }),
);

router.get(
  '/coaches',
  requireRole('owner', 'coach'),
  asyncHandler(async (_req, res) => {
    const coaches = await User.find({ role: 'coach' }).sort({ name: 1 }).lean();
    res.json({ items: coaches.map(publicUser) });
  }),
);

export default router;
