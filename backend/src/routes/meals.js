import { Router } from 'express';
import { z } from 'zod';
import { Food, MealLog, DietPlan } from '../models/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { parseLimiter, validate, validId } from '../middleware/common.js';
import { asyncHandler, HttpError, pageParams } from '../utils/http.js';
import { defaultMealType, karachiDay } from '../utils/time.js';
import { parseMealText, AiUnavailableError } from '../services/gemini.js';
import { matchParsedItems } from '../services/mealMatch.js';
import { itemNutrition, sumTotals } from '../services/nutrition.js';

const router = Router();
router.use(requireAuth, requireRole('member'));

const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'];

router.post(
  '/parse',
  parseLimiter,
  validate(z.object({ text: z.string().trim().min(2, 'Type what you ate').max(400), mealType: z.enum(MEAL_TYPES).optional() })),
  asyncHandler(async (req, res) => {
    const mealType = req.body.mealType || defaultMealType();
    try {
      const parsed = await parseMealText(req.user._id, req.body.text);
      const items = await matchParsedItems(parsed.items);
      const matched = items.filter((i) => i.matched);
      res.json({ mealType, sourceText: req.body.text, items, totals: sumTotals(matched), unmatched: items.length - matched.length });
    } catch (e) {
      if (e instanceof AiUnavailableError) {
        return res.status(503).json({ error: `${e.message} Add foods with search instead.`, fallback: 'manual' });
      }
      throw e;
    }
  }),
);

const saveSchema = z.object({
  mealType: z.enum(MEAL_TYPES),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  sourceText: z.string().max(400).optional(),
  items: z.array(z.object({ foodId: z.string(), servings: z.coerce.number().min(0.1).max(20) })).min(1, 'Add at least one food'),
});

// Snapshots nutrition from the database at save time so later edits never change history.
async function buildItems(items) {
  const foods = await Food.find({ _id: { $in: items.map((i) => i.foodId) } }).lean();
  const byId = new Map(foods.map((f) => [String(f._id), f]));
  return items.map((i) => {
    const food = byId.get(String(i.foodId));
    if (!food) throw new HttpError(400, 'One of the foods no longer exists. Search for it again.');
    return itemNutrition(food, i.servings);
  });
}

router.post(
  '/',
  validate(saveSchema),
  asyncHandler(async (req, res) => {
    const date = req.body.date || karachiDay();
    if (date > karachiDay()) throw new HttpError(400, 'You cannot log meals for a future day');
    const items = await buildItems(req.body.items);
    const log = await MealLog.create({ userId: req.user._id, date, mealType: req.body.mealType, sourceText: req.body.sourceText, items, totals: sumTotals(items) });
    res.status(201).json({ meal: log });
  }),
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = pageParams(req.query, { limit: 30, maxLimit: 100 });
    const filter = { userId: req.user._id };
    if (req.query.date) filter.date = req.query.date;
    if (req.query.from || req.query.to) filter.date = { ...(req.query.from ? { $gte: req.query.from } : {}), ...(req.query.to ? { $lte: req.query.to } : {}) };
    const [items, total] = await Promise.all([
      MealLog.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
      MealLog.countDocuments(filter),
    ]);
    res.json({ items, page, limit, total, pages: Math.ceil(total / limit) || 1 });
  }),
);

export async function dailySummary(userId, date) {
  const [logs, plan] = await Promise.all([
    MealLog.find({ userId, date }).sort({ createdAt: 1 }).lean(),
    DietPlan.findOne({ userId, status: 'approved' }).sort({ approvedAt: -1 }).select('targets').lean(),
  ]);
  const totals = sumTotals(logs.map((l) => l.totals));
  const targets = plan?.targets || null;
  const remaining = targets
    ? {
        calories: Math.round(targets.calories - totals.calories),
        protein: Math.round((targets.protein - totals.protein) * 10) / 10,
        carbs: Math.round((targets.carbs - totals.carbs) * 10) / 10,
        fat: Math.round((targets.fat - totals.fat) * 10) / 10,
      }
    : null;
  const byMeal = MEAL_TYPES.map((t) => ({ mealType: t, totals: sumTotals(logs.filter((l) => l.mealType === t).map((l) => l.totals)), count: logs.filter((l) => l.mealType === t).length }));
  return { date, totals, targets, remaining, byMeal, logs };
}

router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date || '') ? req.query.date : karachiDay();
    res.json(await dailySummary(req.user._id, date));
  }),
);

router.patch(
  '/:id',
  validId(),
  validate(saveSchema.partial().extend({ items: saveSchema.shape.items.optional() })),
  asyncHandler(async (req, res) => {
    const log = await MealLog.findOne({ _id: req.params.id, userId: req.user._id });
    if (!log) throw new HttpError(404, 'Meal not found');
    if (req.body.mealType) log.mealType = req.body.mealType;
    if (req.body.items) {
      log.items = await buildItems(req.body.items);
      log.totals = sumTotals(log.items);
    }
    await log.save();
    res.json({ meal: log });
  }),
);

router.delete(
  '/:id',
  validId(),
  asyncHandler(async (req, res) => {
    const log = await MealLog.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!log) throw new HttpError(404, 'Meal not found');
    res.json({ ok: true });
  }),
);

export default router;
