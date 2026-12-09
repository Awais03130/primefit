import { Router } from 'express';
import { z } from 'zod';
import { ChatMessage, DietPlan, Food, Profile } from '../models/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { chatLimiter, validate } from '../middleware/common.js';
import { asyncHandler, pageParams } from '../utils/http.js';
import { karachiDay } from '../utils/time.js';
import { answerFromData, AiUnavailableError } from '../services/gemini.js';
import { dailySummary } from './meals.js';
import { foodAllowed } from '../services/nutrition.js';

const router = Router();
router.use(requireAuth, requireRole('member'));

const SAFE_FALLBACK = 'I could not answer that safely from your plan data. Please ask your coach.';

// Builds the only data the model is allowed to use.
export async function buildChatContext(userId) {
  const today = karachiDay();
  const [profile, plan, summary] = await Promise.all([
    Profile.findOne({ userId }).lean(),
    DietPlan.findOne({ userId, status: 'approved' }).sort({ approvedAt: -1 }).lean(),
    dailySummary(userId, today),
  ]);
  if (!plan) return { hasPlan: false };
  const dayIndex = ((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7) + 1; // Monday = day 1
  const todayPlan = plan.days.find((d) => d.day === dayIndex) || plan.days[0];
  const remaining = summary.remaining;
  const foods = await Food.find({ category: { $nin: ['condiment', 'sweet', 'fast_food'] } }).lean();
  const candidates = foods
    .filter((f) => foodAllowed(f, profile?.restrictions || [], profile?.customRestrictions || []))
    .filter((f) => f.calories > 0 && f.calories <= Math.max(remaining.calories, 0) + 50)
    .map((f) => ({ f, score: (f.protein * 4) / Math.max(f.calories, 1) - f.pricePKR / 5000 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
    .map(({ f }) => ({ id: String(f._id), name: f.name, servingDescription: f.servingDescription, calories: f.calories, protein: f.protein, carbs: f.carbs, fat: f.fat, pricePKR: f.pricePKR }));
  return {
    hasPlan: true,
    data: {
      profile: { goal: profile?.goal, restrictions: [...(profile?.restrictions || []), ...(profile?.customRestrictions || [])] },
      targets: { calories: plan.targets.calories, protein: plan.targets.protein },
      todayPlan: todayPlan.meals.map((m) => ({ mealType: m.mealType, items: m.items.map((i) => `${i.servings} x ${i.name} (${i.calories} kcal)`) })),
      eatenToday: { calories: summary.totals.calories, protein: summary.totals.protein },
      remaining: { calories: remaining.calories, protein: remaining.protein },
      candidateFoods: candidates,
    },
    planFoodNames: todayPlan.meals.flatMap((m) => m.items.map((i) => i.name)),
    allFoodNames: foods.map((f) => f.name),
  };
}

// BOT-6: every food the answer names must come from the retrieved list.
export function postCheck(answer, foodsUsed, ctx) {
  const allowed = new Set([...ctx.data.candidateFoods.map((f) => f.name.toLowerCase()), ...ctx.planFoodNames.map((n) => n.toLowerCase())]);
  if (foodsUsed.some((n) => !allowed.has(n.toLowerCase()))) return false;
  const text = answer.toLowerCase();
  return !ctx.allFoodNames.some((n) => n.length >= 5 && text.includes(n.toLowerCase()) && !allowed.has(n.toLowerCase()));
}

router.post(
  '/',
  chatLimiter,
  validate(z.object({ message: z.string().trim().min(1, 'Type a question').max(500) })),
  asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const question = await ChatMessage.create({ userId, role: 'user', text: req.body.message });
    const ctx = await buildChatContext(userId);
    let answer;
    let foodIds = [];
    if (!ctx.hasPlan) {
      answer = 'Your diet plan is still waiting for coach approval, so I do not have your targets yet. Once your coach approves it I can help with food questions.';
    } else {
      try {
        const out = await answerFromData(userId, req.body.message, ctx.data);
        if (postCheck(out.answer, out.foodsUsed, ctx)) {
          answer = out.answer;
          const byName = new Map(ctx.data.candidateFoods.map((f) => [f.name.toLowerCase(), f.id]));
          foodIds = out.foodsUsed.map((n) => byName.get(n.toLowerCase())).filter(Boolean);
        } else {
          answer = SAFE_FALLBACK;
        }
      } catch (e) {
        if (!(e instanceof AiUnavailableError)) throw e;
        await ChatMessage.deleteOne({ _id: question._id });
        return res.status(503).json({ error: `${e.message} Try again later or ask your coach.` });
      }
    }
    const reply = await ChatMessage.create({ userId, role: 'assistant', text: answer, foodIds });
    const foods = foodIds.length ? await Food.find({ _id: { $in: foodIds } }).select('name calories protein servingDescription').lean() : [];
    res.status(201).json({ reply, foods });
  }),
);

router.get(
  '/history',
  asyncHandler(async (req, res) => {
    const { limit, skip } = pageParams(req.query, { limit: 50, maxLimit: 200 });
    const items = await ChatMessage.find({ userId: req.user._id }).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('foodIds', 'name calories protein servingDescription').lean();
    res.json({ items: items.reverse() });
  }),
);

export default router;
