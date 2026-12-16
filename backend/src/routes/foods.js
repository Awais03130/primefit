import { Router } from 'express';
import { z } from 'zod';
import { Food } from '../models/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate, validId } from '../middleware/common.js';
import { asyncHandler, HttpError, pageParams, escapeRegex } from '../utils/http.js';
import { checkFoodNumbers } from '../services/foodCheck.js';

const router = Router();
router.use(requireAuth);

export const FOOD_CATEGORIES = [
  'bread', 'rice', 'rice_dish', 'daal', 'sabzi', 'chicken', 'mutton', 'beef', 'fish', 'kebab', 'egg', 'dairy',
  'fruit', 'snack', 'drink', 'sweet', 'fast_food', 'breakfast_cereal', 'protein', 'salad', 'nuts', 'condiment',
];
const TAGS = ['vegetarian', 'halal', 'contains-dairy', 'contains-nuts', 'contains-beef'];

const foodSchema = z.object({
  name: z.string().trim().min(2).max(80),
  aliases: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  category: z.enum(FOOD_CATEGORIES),
  servingDescription: z.string().trim().min(1).max(60),
  servingGrams: z.coerce.number().min(1).max(2000),
  calories: z.coerce.number().min(0).max(3000),
  protein: z.coerce.number().min(0).max(300),
  carbs: z.coerce.number().min(0).max(500),
  fat: z.coerce.number().min(0).max(300),
  pricePKR: z.coerce.number().min(0).max(100000),
  dietTags: z.array(z.enum(TAGS)).default([]),
  isMainDish: z.boolean().optional(),
});

// Every food is checked before it is saved, so plans and meal logs never use a typo.
function refuseBadNumbers(res, food) {
  const problems = checkFoodNumbers(food);
  if (!problems.length) return false;
  res.status(422).json({ error: problems[0], reasons: problems });
  return true;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = pageParams(req.query, { limit: 30, maxLimit: 300 });
    const filter = {};
    if (req.query.q) {
      const rx = new RegExp(escapeRegex(String(req.query.q).trim()), 'i');
      filter.$or = [{ name: rx }, { aliases: rx }];
    }
    if (req.query.category) filter.category = req.query.category;
    if (req.query.verified === 'true') filter.verified = true;
    if (req.query.verified === 'false') filter.verified = false;
    const [items, total] = await Promise.all([
      Food.find(filter).sort({ name: 1 }).skip(skip).limit(limit).lean(),
      Food.countDocuments(filter),
    ]);
    res.json({ items, page, limit, total, pages: Math.ceil(total / limit) || 1, categories: FOOD_CATEGORIES });
  }),
);

router.get('/:id', validId(), asyncHandler(async (req, res) => {
  const food = await Food.findById(req.params.id).lean();
  if (!food) throw new HttpError(404, 'Food not found');
  res.json({ food });
}));

router.post('/', requireRole('owner'), validate(foodSchema), asyncHandler(async (req, res) => {
  if (refuseBadNumbers(res, req.body)) return;
  res.status(201).json({ food: await Food.create({ ...req.body, verified: true }) });
}));

router.put('/:id', requireRole('owner'), validId(), validate(foodSchema.partial()), asyncHandler(async (req, res) => {
  const food = await Food.findById(req.params.id);
  if (!food) throw new HttpError(404, 'Food not found');
  food.set(req.body);
  if (refuseBadNumbers(res, food.toObject())) return;
  food.verified = true;
  await food.save();
  res.json({ food });
}));

// Runs the number check again for one food (kept for older screens).
router.patch('/:id/verify', requireRole('owner'), validId(), asyncHandler(async (req, res) => {
  const food = await Food.findById(req.params.id);
  if (!food) throw new HttpError(404, 'Food not found');
  if (refuseBadNumbers(res, food.toObject())) return;
  food.verified = true;
  await food.save();
  res.json({ food });
}));

router.delete('/:id', requireRole('owner'), validId(), asyncHandler(async (req, res) => {
  const food = await Food.findByIdAndDelete(req.params.id);
  if (!food) throw new HttpError(404, 'Food not found');
  res.json({ ok: true });
}));

export default router;
