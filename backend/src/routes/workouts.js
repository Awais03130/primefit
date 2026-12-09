import { Router } from 'express';
import { z } from 'zod';
import { Exercise, WorkoutPlan, WorkoutLog, NextTarget, Profile, User } from '../models/index.js';
import { requireAuth, requireRole, assertMemberAccess, memberScopeFilter } from '../middleware/auth.js';
import { validate, validId } from '../middleware/common.js';
import { asyncHandler, HttpError, pageParams } from '../utils/http.js';
import { karachiDay } from '../utils/time.js';
import { generateWorkoutPlan, nextTarget } from '../services/workout.js';
import { sendTemplate } from '../services/mailer.js';
import { ageOn } from '../utils/time.js';

const router = Router();
router.use(requireAuth);

router.get('/exercises', asyncHandler(async (_req, res) => {
  res.json({ items: await Exercise.find({}).sort({ muscleGroup: 1, name: 1 }).lean() });
}));

// ---------- Plans ----------
router.post(
  '/workout-plans/generate',
  validate(z.object({ userId: z.string().optional(), daysPerWeek: z.coerce.number().int().min(3).max(6).optional() })),
  asyncHandler(async (req, res) => {
    const userId = req.user.role === 'member' ? req.user._id : req.body.userId;
    if (!userId) throw new HttpError(400, 'Choose a member');
    await assertMemberAccess(req.user, userId);
    const profile = await Profile.findOne({ userId }).lean();
    if (!profile?.goal || !profile?.dob) throw new HttpError(422, 'Complete the profile (date of birth and goal) before generating a workout plan.');
    if (ageOn(profile.dob) < 18) throw new HttpError(422, 'Members under 18 do not get an automatic plan. The coach prepares it manually.');
    const daysPerWeek = req.body.daysPerWeek || profile.trainingDaysPerWeek || 3;
    const exercises = await Exercise.find({}).lean();
    const generated = generateWorkoutPlan({ exercises, daysPerWeek, goal: profile.goal });
    const last = await WorkoutPlan.findOne({ userId }).sort({ version: -1 }).select('version').lean();
    await WorkoutPlan.updateMany({ userId, status: 'draft' }, { $set: { status: 'superseded' } });
    const plan = await WorkoutPlan.create({ userId, status: 'draft', ...generated, createdBy: req.user._id, version: (last?.version || 0) + 1 });
    res.status(201).json({ plan, message: 'Workout plan created. It is waiting for coach approval.' });
  }),
);

router.get('/workout-plans/me', requireRole('member'), asyncHandler(async (req, res) => {
  const [plan, pending] = await Promise.all([
    WorkoutPlan.findOne({ userId: req.user._id, status: 'approved' }).sort({ approvedAt: -1 }).lean(),
    WorkoutPlan.findOne({ userId: req.user._id, status: { $in: ['draft', 'rejected'] } }).sort({ createdAt: -1 }).select('status createdAt rejectionReason').lean(),
  ]);
  res.json({ plan, pending });
}));

router.get('/workout-plans', requireRole('coach', 'owner'), asyncHandler(async (req, res) => {
  const filter = await memberScopeFilter(req.user);
  if (req.query.status) filter.status = req.query.status;
  if (req.query.userId) {
    await assertMemberAccess(req.user, req.query.userId);
    filter.userId = req.query.userId;
  }
  res.json({ items: await WorkoutPlan.find(filter).sort({ createdAt: -1 }).limit(100).populate('userId', 'name memberCode').lean() });
}));

router.get('/workout-plans/:id', validId(), asyncHandler(async (req, res) => {
  const plan = await WorkoutPlan.findById(req.params.id).populate('userId', 'name memberCode').lean();
  if (!plan) throw new HttpError(404, 'Plan not found');
  await assertMemberAccess(req.user, plan.userId._id);
  if (req.user.role === 'member' && plan.status !== 'approved') throw new HttpError(403, 'This plan is waiting for coach approval');
  const profile = await Profile.findOne({ userId: plan.userId._id }).select('goal trainingDaysPerWeek dob').lean();
  res.json({ plan, profile });
}));

async function loadPlan(req) {
  const plan = await WorkoutPlan.findById(req.params.id);
  if (!plan) throw new HttpError(404, 'Plan not found');
  await assertMemberAccess(req.user, plan.userId);
  if (plan.status !== 'draft') throw new HttpError(409, 'Only draft plans can be changed');
  return plan;
}

const daySchema = z.array(
  z.object({
    name: z.string().min(1).max(40),
    exercises: z.array(z.object({ exerciseId: z.string(), sets: z.coerce.number().int().min(1).max(8), repMin: z.coerce.number().int().min(1).max(30), repMax: z.coerce.number().int().min(1).max(30) })).min(1),
  }),
);

router.patch('/workout-plans/:id', requireRole('coach', 'owner'), validId(), validate(z.object({ days: daySchema.optional(), coachNote: z.string().max(1000).optional() })), asyncHandler(async (req, res) => {
  const plan = await loadPlan(req);
  if (req.body.days) {
    const ex = await Exercise.find({ _id: { $in: req.body.days.flatMap((d) => d.exercises.map((e) => e.exerciseId)) } }).lean();
    const byId = new Map(ex.map((e) => [String(e._id), e]));
    plan.days = req.body.days.map((d) => ({
      name: d.name,
      exercises: d.exercises.map((e) => {
        const found = byId.get(String(e.exerciseId));
        if (!found) throw new HttpError(400, 'Exercise not found');
        if (e.repMin > e.repMax) throw new HttpError(400, 'Rep range minimum must be below the maximum');
        return { exerciseId: found._id, name: found.name, type: found.type, sets: e.sets, repMin: e.repMin, repMax: e.repMax };
      }),
    }));
  }
  if (req.body.coachNote !== undefined) plan.coachNote = req.body.coachNote;
  await plan.save();
  res.json({ plan });
}));

router.post('/workout-plans/:id/approve', requireRole('coach', 'owner'), validId(), asyncHandler(async (req, res) => {
  const plan = await loadPlan(req);
  await WorkoutPlan.updateMany({ userId: plan.userId, status: 'approved' }, { $set: { status: 'superseded' } });
  plan.status = 'approved';
  plan.approvedBy = req.user._id;
  plan.approvedAt = new Date();
  if (req.body?.coachNote) plan.coachNote = req.body.coachNote;
  await plan.save();
  const member = await User.findById(plan.userId).lean();
  sendTemplate('planApproved', member, member.name, 'workout', plan.coachNote).catch(() => {});
  res.json({ plan });
}));

router.post('/workout-plans/:id/reject', requireRole('coach', 'owner'), validId(), validate(z.object({ reason: z.string().trim().min(3, 'Give a reason').max(500) })), asyncHandler(async (req, res) => {
  const plan = await loadPlan(req);
  plan.status = 'rejected';
  plan.rejectionReason = req.body.reason;
  await plan.save();
  const member = await User.findById(plan.userId).lean();
  sendTemplate('planRejected', member, member.name, 'workout', req.body.reason).catch(() => {});
  res.json({ plan });
}));

// ---------- Logs and progression ----------
async function recomputeTarget(userId, exerciseId, repMin, repMax, isDemo = false) {
  const ex = await Exercise.findById(exerciseId).lean();
  if (!ex) return null;
  const logs = await WorkoutLog.find({ userId, 'entries.exerciseId': exerciseId }).sort({ date: -1, createdAt: -1 }).limit(2).lean();
  const sessions = logs.map((l) => l.entries.find((e) => String(e.exerciseId) === String(exerciseId))).filter(Boolean);
  const t = nextTarget({ sessions, repMin: repMin ?? ex.defaultRepMin, repMax: repMax ?? ex.defaultRepMax, type: ex.type });
  if (!t) return null;
  return NextTarget.findOneAndUpdate(
    { userId, exerciseId },
    { $set: { weightKg: t.weightKg, reps: t.reps, source: 'rule', flag: t.flag || null, note: null, overriddenBy: null, isDemo } },
    { upsert: true, new: true },
  ).lean();
}
export { recomputeTarget };

const logSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dayName: z.string().max(40).optional(),
  entries: z
    .array(
      z.object({
        exerciseId: z.string(),
        sets: z.array(z.object({ reps: z.coerce.number().int().min(0).max(100), weightKg: z.coerce.number().min(0).max(500) })).min(1),
      }),
    )
    .min(1, 'Log at least one exercise'),
});

router.post('/workout-logs', requireRole('member'), validate(logSchema), asyncHandler(async (req, res) => {
  const date = req.body.date || karachiDay();
  if (date > karachiDay()) throw new HttpError(400, 'You cannot log a future session');
  const ex = await Exercise.find({ _id: { $in: req.body.entries.map((e) => e.exerciseId) } }).lean();
  const byId = new Map(ex.map((e) => [String(e._id), e]));
  const entries = req.body.entries.map((e) => {
    const found = byId.get(String(e.exerciseId));
    if (!found) throw new HttpError(400, 'Exercise not found');
    return { exerciseId: found._id, name: found.name, sets: e.sets };
  });
  const log = await WorkoutLog.create({ userId: req.user._id, date, dayName: req.body.dayName, entries });
  const plan = await WorkoutPlan.findOne({ userId: req.user._id, status: 'approved' }).sort({ approvedAt: -1 }).lean();
  const ranges = new Map((plan?.days || []).flatMap((d) => d.exercises.map((e) => [String(e.exerciseId), e])));
  const targets = [];
  for (const e of entries) {
    const r = ranges.get(String(e.exerciseId));
    targets.push(await recomputeTarget(req.user._id, e.exerciseId, r?.repMin, r?.repMax));
  }
  res.status(201).json({ log, targets: targets.filter(Boolean) });
}));

router.get('/workout-logs', asyncHandler(async (req, res) => {
  const userId = req.user.role === 'member' ? req.user._id : req.query.userId;
  if (!userId) throw new HttpError(400, 'Choose a member');
  await assertMemberAccess(req.user, userId);
  const { page, limit, skip } = pageParams(req.query, { limit: 20, maxLimit: 100 });
  const filter = { userId };
  if (req.query.exerciseId) filter['entries.exerciseId'] = req.query.exerciseId;
  const [items, total] = await Promise.all([
    WorkoutLog.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    WorkoutLog.countDocuments(filter),
  ]);
  res.json({ items, page, limit, total, pages: Math.ceil(total / limit) || 1 });
}));

router.get('/targets/me', requireRole('member'), asyncHandler(async (req, res) => {
  res.json({ items: await NextTarget.find({ userId: req.user._id }).populate('exerciseId', 'name type muscleGroup').populate('overriddenBy', 'name').lean() });
}));

router.get('/targets', requireRole('coach', 'owner'), asyncHandler(async (req, res) => {
  if (!req.query.userId) throw new HttpError(400, 'Choose a member');
  await assertMemberAccess(req.user, req.query.userId);
  res.json({ items: await NextTarget.find({ userId: req.query.userId }).populate('exerciseId', 'name type muscleGroup').populate('overriddenBy', 'name').lean() });
}));

router.patch('/targets/:id', requireRole('coach', 'owner'), validId(), validate(z.object({ weightKg: z.coerce.number().min(0).max(500), reps: z.coerce.number().int().min(1).max(50), note: z.string().trim().min(2, 'Add a short note explaining the change').max(300) })), asyncHandler(async (req, res) => {
  const t = await NextTarget.findById(req.params.id);
  if (!t) throw new HttpError(404, 'Target not found');
  await assertMemberAccess(req.user, t.userId);
  Object.assign(t, { weightKg: req.body.weightKg, reps: req.body.reps, note: req.body.note, source: 'coach', overriddenBy: req.user._id, flag: null });
  await t.save();
  res.json({ target: t });
}));

export default router;
