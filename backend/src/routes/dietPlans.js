import { Router } from 'express';
import { z } from 'zod';
import { DietPlan, Food, Profile, User } from '../models/index.js';
import { requireAuth, requireRole, assertMemberAccess, memberScopeFilter } from '../middleware/auth.js';
import { validate, validId } from '../middleware/common.js';
import { asyncHandler, HttpError } from '../utils/http.js';
import { calculateTargets, limitViolations, macrosForCalories } from '../services/nutrition.js';
import { generateDietPlan, recalcPlanDays } from '../services/dietGenerator.js';
import { sendTemplate } from '../services/mailer.js';
import { DISCLAIMER } from '../config/rules.js';

const router = Router();
router.use(requireAuth);

router.post(
  '/generate',
  requireRole('member', 'coach', 'owner'),
  validate(z.object({ userId: z.string().optional(), seed: z.coerce.number().int().min(1).max(1e9).optional() })),
  asyncHandler(async (req, res) => {
    const userId = req.user.role === 'member' ? req.user._id : req.body.userId;
    if (!userId) throw new HttpError(400, 'Choose a member');
    await assertMemberAccess(req.user, userId);
    const profile = await Profile.findOne({ userId }).lean();
    const calc = calculateTargets(profile);
    if (!calc.ok) return res.status(422).json({ error: calc.reasons[0], reasons: calc.reasons, underAge: !!calc.underAge });
    const foods = await Food.find({}).lean();
    const seed = req.body.seed || Math.floor(Date.now() / 1000) % 100000;
    const result = generateDietPlan({ foods, targets: calc.targets, profile, seed });
    if (!result.ok) return res.status(422).json({ error: result.reason, lowestFeasibleCostPKR: result.lowestFeasibleCostPKR });
    const warnings = [];
    if (!result.plan.feasible) warnings.push('Some days could not reach the exact calorie or protein window. Review before approving.');
    if (result.plan.unverified.length) warnings.push(`Uses unverified foods: ${result.plan.unverified.slice(0, 8).join(', ')}${result.plan.unverified.length > 8 ? '…' : ''}`);
    const last = await DietPlan.findOne({ userId }).sort({ version: -1 }).select('version').lean();
    // Older drafts are replaced by the new draft. The approved plan stays active until a new one is approved.
    await DietPlan.updateMany({ userId, status: 'draft' }, { $set: { status: 'superseded' } });
    const plan = await DietPlan.create({
      userId,
      status: 'draft',
      targets: calc.targets,
      tdee: calc.tdee,
      days: result.plan.days,
      weeklyCostPKR: result.plan.weeklyCostPKR,
      budgetPKR: profile.weeklyBudgetPKR,
      withinBudget: true,
      warnings,
      seed,
      createdBy: req.user._id,
      version: (last?.version || 0) + 1,
    });
    res.status(201).json({ plan, message: 'Plan created. It is waiting for coach approval.' });
  }),
);

router.get(
  '/me',
  requireRole('member'),
  asyncHandler(async (req, res) => {
    const [approved, pending] = await Promise.all([
      DietPlan.findOne({ userId: req.user._id, status: 'approved' }).sort({ approvedAt: -1 }).lean(),
      DietPlan.findOne({ userId: req.user._id, status: { $in: ['draft', 'rejected'] } }).sort({ createdAt: -1 }).select('status createdAt rejectionReason version').lean(),
    ]);
    res.json({ plan: approved, pending, disclaimer: DISCLAIMER });
  }),
);

router.get(
  '/',
  requireRole('coach', 'owner'),
  asyncHandler(async (req, res) => {
    const filter = await memberScopeFilter(req.user);
    if (req.query.status) filter.status = req.query.status;
    if (req.query.userId) {
      await assertMemberAccess(req.user, req.query.userId);
      filter.userId = req.query.userId;
    }
    const items = await DietPlan.find(filter).sort({ createdAt: -1 }).limit(100).populate('userId', 'name memberCode').select('-days').lean();
    res.json({ items });
  }),
);

async function loadForCoach(req) {
  const plan = await DietPlan.findById(req.params.id);
  if (!plan) throw new HttpError(404, 'Plan not found');
  await assertMemberAccess(req.user, plan.userId);
  return plan;
}

router.get(
  '/:id',
  validId(),
  asyncHandler(async (req, res) => {
    const plan = await DietPlan.findById(req.params.id).populate('userId', 'name memberCode email').lean();
    if (!plan) throw new HttpError(404, 'Plan not found');
    await assertMemberAccess(req.user, plan.userId._id);
    if (req.user.role === 'member' && plan.status !== 'approved') throw new HttpError(403, 'This plan is waiting for coach approval');
    const profile = await Profile.findOne({ userId: plan.userId._id }).select('sex weeklyBudgetPKR restrictions customRestrictions mealsPerDay').lean();
    res.json({ plan, profile, disclaimer: DISCLAIMER });
  }),
);

const editSchema = z.object({
  calories: z.coerce.number().min(800).max(5000).optional(),
  coachNote: z.string().max(1000).optional(),
  days: z
    .array(
      z.object({
        day: z.number(),
        meals: z.array(z.object({ mealType: z.string(), targetCalories: z.number().optional(), items: z.array(z.object({ foodId: z.string(), servings: z.coerce.number().min(0.25).max(10) })) })),
      }),
    )
    .length(7)
    .optional(),
});

router.patch(
  '/:id',
  requireRole('coach', 'owner'),
  validId(),
  validate(editSchema),
  asyncHandler(async (req, res) => {
    const plan = await loadForCoach(req);
    if (plan.status !== 'draft') throw new HttpError(409, 'Only draft plans can be edited. Generate a new draft first.');
    const profile = await Profile.findOne({ userId: plan.userId }).lean();
    if (req.body.calories !== undefined) {
      const reasons = limitViolations({ calories: req.body.calories, sex: profile.sex, tdee: plan.tdee });
      if (reasons.length) return res.status(422).json({ error: reasons[0], reasons });
      plan.targets = macrosForCalories(req.body.calories, profile.weightKg, profile.goal);
    }
    if (req.body.days) {
      const ids = req.body.days.flatMap((d) => d.meals.flatMap((m) => m.items.map((i) => i.foodId)));
      const foods = await Food.find({ _id: { $in: ids } }).lean();
      const byId = new Map(foods.map((f) => [String(f._id), f]));
      const days = req.body.days.map((d) => ({
        day: d.day,
        meals: d.meals.map((m) => ({
          mealType: m.mealType,
          targetCalories: m.targetCalories,
          items: m.items.map((i) => {
            const f = byId.get(String(i.foodId));
            if (!f) throw new HttpError(400, 'A food in the plan no longer exists');
            return {
              foodId: f._id,
              name: f.name,
              servings: i.servings,
              calories: Math.round(f.calories * i.servings),
              protein: Math.round(f.protein * i.servings * 10) / 10,
              carbs: Math.round(f.carbs * i.servings * 10) / 10,
              fat: Math.round(f.fat * i.servings * 10) / 10,
              pricePKR: Math.round(f.pricePKR * i.servings),
              verified: !!f.verified,
            };
          }),
        })),
      }));
      const recalced = recalcPlanDays(days);
      plan.days = recalced.days;
      plan.weeklyCostPKR = recalced.weeklyCostPKR;
      plan.withinBudget = recalced.weeklyCostPKR <= (profile.weeklyBudgetPKR || Infinity);
      const unverified = [...new Set(days.flatMap((d) => d.meals.flatMap((m) => m.items.filter((i) => !i.verified).map((i) => i.name))))];
      plan.warnings = unverified.length ? [`Uses unverified foods: ${unverified.slice(0, 8).join(', ')}`] : [];
    }
    if (req.body.coachNote !== undefined) plan.coachNote = req.body.coachNote;
    await plan.save();
    res.json({ plan });
  }),
);

router.post(
  '/:id/approve',
  requireRole('coach', 'owner'),
  validId(),
  validate(z.object({ coachNote: z.string().max(1000).optional() })),
  asyncHandler(async (req, res) => {
    const plan = await loadForCoach(req);
    if (plan.status !== 'draft') throw new HttpError(409, 'Only draft plans can be approved');
    const profile = await Profile.findOne({ userId: plan.userId }).lean();
    const reasons = limitViolations({ calories: plan.targets.calories, sex: profile.sex, tdee: plan.tdee });
    if (reasons.length) return res.status(422).json({ error: reasons[0], reasons });
    if (profile.weeklyBudgetPKR && plan.weeklyCostPKR > profile.weeklyBudgetPKR) {
      return res.status(422).json({ error: `Weekly cost PKR ${plan.weeklyCostPKR} is over the member's budget of PKR ${profile.weeklyBudgetPKR}. Swap foods or regenerate.` });
    }
    await DietPlan.updateMany({ userId: plan.userId, status: 'approved' }, { $set: { status: 'superseded' } });
    plan.status = 'approved';
    plan.approvedBy = req.user._id;
    plan.approvedAt = new Date();
    if (req.body.coachNote !== undefined) plan.coachNote = req.body.coachNote;
    await plan.save();
    const member = await User.findById(plan.userId).lean();
    sendTemplate('planApproved', member, member.name, 'diet', plan.coachNote).catch(() => {});
    res.json({ plan });
  }),
);

router.post(
  '/:id/reject',
  requireRole('coach', 'owner'),
  validId(),
  validate(z.object({ reason: z.string().trim().min(3, 'Give a reason so the member knows what to change').max(500) })),
  asyncHandler(async (req, res) => {
    const plan = await loadForCoach(req);
    if (plan.status !== 'draft') throw new HttpError(409, 'Only draft plans can be rejected');
    plan.status = 'rejected';
    plan.rejectionReason = req.body.reason;
    await plan.save();
    const member = await User.findById(plan.userId).lean();
    sendTemplate('planRejected', member, member.name, 'diet', req.body.reason).catch(() => {});
    res.json({ plan });
  }),
);

export default router;
