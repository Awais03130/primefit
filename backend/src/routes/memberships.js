import { Router } from 'express';
import { z } from 'zod';
import { MembershipPlan, Membership, User } from '../models/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate, validId } from '../middleware/common.js';
import { asyncHandler, HttpError, pageParams } from '../utils/http.js';
import { addDays, karachiDay } from '../utils/time.js';
import { statusFor, currentMembership } from '../services/membership.js';

const router = Router();
router.use(requireAuth);

const planSchema = z.object({
  name: z.string().trim().min(2).max(60),
  durationDays: z.coerce.number().int().min(1).max(730),
  pricePKR: z.coerce.number().min(0).max(1000000),
  active: z.boolean().optional(),
});

router.get(
  '/membership-plans',
  asyncHandler(async (req, res) => {
    const filter = req.user.role === 'owner' && req.query.all === 'true' ? {} : { active: true };
    res.json({ items: await MembershipPlan.find(filter).sort({ durationDays: 1 }).lean() });
  }),
);

router.post(
  '/membership-plans',
  requireRole('owner'),
  validate(planSchema),
  asyncHandler(async (req, res) => res.status(201).json({ plan: await MembershipPlan.create(req.body) })),
);

router.put(
  '/membership-plans/:id',
  requireRole('owner'),
  validId(),
  validate(planSchema.partial()),
  asyncHandler(async (req, res) => {
    const plan = await MembershipPlan.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true });
    if (!plan) throw new HttpError(404, 'Plan not found');
    res.json({ plan });
  }),
);

// "Delete" deactivates so existing memberships keep their history.
router.delete(
  '/membership-plans/:id',
  requireRole('owner'),
  validId(),
  asyncHandler(async (req, res) => {
    const plan = await MembershipPlan.findByIdAndUpdate(req.params.id, { $set: { active: false } }, { new: true });
    if (!plan) throw new HttpError(404, 'Plan not found');
    res.json({ plan });
  }),
);

router.post(
  '/memberships',
  requireRole('owner'),
  validate(z.object({ userId: z.string(), planId: z.string(), startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be YYYY-MM-DD') })),
  asyncHandler(async (req, res) => {
    const [member, plan] = await Promise.all([
      User.findOne({ _id: req.body.userId, role: 'member' }).lean(),
      MembershipPlan.findOne({ _id: req.body.planId, active: true }).lean(),
    ]);
    if (!member) throw new HttpError(404, 'Member not found');
    if (!plan) throw new HttpError(404, 'Membership plan not found or inactive');
    const endDate = addDays(req.body.startDate, plan.durationDays - 1);
    const doc = { userId: member._id, planId: plan._id, startDate: req.body.startDate, endDate };
    doc.status = statusFor({ ...doc, status: 'active' });
    const membership = await Membership.create(doc);
    res.status(201).json({ membership });
  }),
);

router.get(
  '/memberships',
  requireRole('owner', 'coach'),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = pageParams(req.query, { limit: 50, maxLimit: 200 });
    const filter = {};
    if (req.query.userId) filter.userId = req.query.userId;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.expiringInDays) {
      const today = karachiDay();
      filter.status = 'active';
      filter.endDate = { $gte: today, $lte: addDays(today, Number(req.query.expiringInDays)) };
    }
    if (req.user.role === 'coach') {
      const ids = (await User.find({ coachId: req.user._id }).distinct('_id')).map(String);
      if (filter.userId && !ids.includes(String(filter.userId))) throw new HttpError(403, 'This member is not assigned to you');
      filter.userId = filter.userId || { $in: ids };
    }
    const [items, total] = await Promise.all([
      Membership.find(filter).sort({ endDate: 1 }).skip(skip).limit(limit).populate('userId', 'name memberCode email').populate('planId', 'name pricePKR durationDays').lean(),
      Membership.countDocuments(filter),
    ]);
    res.json({ items: items.map((m) => ({ ...m, status: statusFor(m) })), page, limit, total, pages: Math.ceil(total / limit) || 1 });
  }),
);

router.patch(
  '/memberships/:id',
  requireRole('owner'),
  validId(),
  validate(z.object({ action: z.enum(['freeze', 'unfreeze']) })),
  asyncHandler(async (req, res) => {
    const m = await Membership.findById(req.params.id);
    if (!m) throw new HttpError(404, 'Membership not found');
    if (req.body.action === 'freeze') m.status = 'frozen';
    else m.status = statusFor({ endDate: m.endDate, status: 'active' });
    await m.save();
    res.json({ membership: m });
  }),
);

router.get(
  '/memberships/me',
  asyncHandler(async (req, res) => {
    res.json({ membership: await currentMembership(req.user._id) });
  }),
);

export default router;
