import { Router } from 'express';
import { z } from 'zod';
import { Attendance, User } from '../models/index.js';
import { requireAuth, requireRole, memberScopeFilter } from '../middleware/auth.js';
import { validate } from '../middleware/common.js';
import { asyncHandler, HttpError, pageParams } from '../utils/http.js';
import { addDays, karachiDay } from '../utils/time.js';
import { signCheckinToken, verifyCheckinToken } from '../services/qr.js';
import { currentMembership } from '../services/membership.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/members/me/qr',
  requireRole('member'),
  asyncHandler(async (req, res) => {
    res.json({ token: signCheckinToken(req.user._id), memberCode: req.user.memberCode, name: req.user.name, expiresInDays: 7 });
  }),
);

export function streakFrom(dates, today = karachiDay()) {
  const set = new Set(dates);
  let streak = 0;
  // A streak can count today or start from yesterday if the member has not come in yet today.
  let day = set.has(today) ? today : addDays(today, -1);
  while (set.has(day)) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
}

router.post(
  '/attendance/check-in',
  requireRole('coach', 'owner'),
  validate(z.object({ token: z.string().optional(), userId: z.string().optional() }).refine((d) => d.token || d.userId, 'Scan a QR code or pick a member')),
  asyncHandler(async (req, res) => {
    const userId = req.body.token ? verifyCheckinToken(req.body.token) : req.body.userId;
    const member = await User.findOne({ _id: userId, role: 'member' }).lean();
    if (!member) throw new HttpError(404, 'Member not found');
    const today = karachiDay();
    const membership = await currentMembership(member._id, today);
    if (!membership) {
      return res.status(409).json({ error: `${member.name} has no membership. Assign a plan before check-in.`, member: { name: member.name, memberCode: member.memberCode } });
    }
    if (membership.status !== 'active') {
      const why = membership.status === 'frozen' ? 'is frozen' : `expired on ${membership.endDate}`;
      return res.status(409).json({ error: `Check-in refused: ${member.name}'s membership ${why}.`, member: { name: member.name, memberCode: member.memberCode }, status: membership.status });
    }
    const existing = await Attendance.findOne({ userId: member._id, date: today }).lean();
    if (existing) {
      return res.status(200).json({ duplicate: true, message: `${member.name} already checked in today. Welcome back.`, member: { name: member.name, memberCode: member.memberCode } });
    }
    try {
      const record = await Attendance.create({ userId: member._id, date: today, method: req.body.token ? 'qr' : 'manual', checkedInBy: req.user._id });
      return res.status(201).json({ duplicate: false, message: `${member.name} checked in.`, record, member: { name: member.name, memberCode: member.memberCode }, membership: { endDate: membership.endDate, plan: membership.planId?.name } });
    } catch (e) {
      if (e.code === 11000) return res.status(200).json({ duplicate: true, message: `${member.name} already checked in today.` });
      throw e;
    }
  }),
);

router.get(
  '/attendance',
  requireRole('coach', 'owner'),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = pageParams(req.query, { limit: 50, maxLimit: 200 });
    const filter = await memberScopeFilter(req.user);
    if (req.user.role === 'coach' && req.query.scope === 'desk') delete filter.userId;
    if (req.query.userId) {
      if (filter.userId?.$in && !filter.userId.$in.some((id) => String(id) === req.query.userId)) throw new HttpError(403, 'This member is not assigned to you');
      filter.userId = req.query.userId;
    }
    if (req.query.from || req.query.to) filter.date = { ...(req.query.from ? { $gte: req.query.from } : {}), ...(req.query.to ? { $lte: req.query.to } : {}) };
    if (req.query.date) filter.date = req.query.date;
    const [items, total] = await Promise.all([
      Attendance.find(filter).sort({ checkedInAt: -1 }).skip(skip).limit(limit).populate('userId', 'name memberCode').populate('checkedInBy', 'name').lean(),
      Attendance.countDocuments(filter),
    ]);
    res.json({ items, page, limit, total, pages: Math.ceil(total / limit) || 1 });
  }),
);

router.get(
  '/attendance/me',
  requireRole('member'),
  asyncHandler(async (req, res) => {
    const from = req.query.from || addDays(karachiDay(), -120);
    const items = await Attendance.find({ userId: req.user._id, date: { $gte: from } }).sort({ date: 1 }).select('date method checkedInAt').lean();
    const all = await Attendance.find({ userId: req.user._id }).select('date').lean();
    res.json({ items, streak: streakFrom(all.map((a) => a.date)), total: all.length });
  }),
);

export default router;
