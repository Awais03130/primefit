// One-time data fixes, run at start-up. Each is recorded in the migrations collection so it
// runs once per database, and a failure is logged without stopping the API.
import { DietPlan, Food, Migration, Profile } from '../models/index.js';
import { FOOD_CORRECTIONS } from '../config/foodCorrections.js';
import { checkFoodNumbers } from './foodCheck.js';
import { isWholeOnly, roundPortion } from './portions.js';
import { generateDietPlan, recalcPlanDays } from './dietGenerator.js';

const TASKS = [
  {
    key: '2026-12-17-food-check',
    // Applies the corrections from the food check and marks every food whose numbers pass.
    async run() {
      for (const c of FOOD_CORRECTIONS) await Food.updateOne({ name: c.name }, { $set: c.set });
      const foods = await Food.find({ verified: { $ne: true } });
      let checked = 0;
      for (const f of foods) {
        if (checkFoodNumbers(f.toObject()).length) continue;
        f.verified = true;
        await f.save();
        checked += 1;
      }
      return `${FOOD_CORRECTIONS.length} corrections, ${checked} foods checked`;
    },
  },
  {
    key: '2026-12-17-plan-portions',
    // Adds each food's portion to existing plan items. Drafts and demo plans that still have half
    // pieces (1.5 roti) are rebuilt from the same targets and seed, so they keep hitting the
    // calorie window with whole pieces. Approved plans of real members keep their amounts.
    async run() {
      const plans = await DietPlan.find({});
      const foods = await Food.find({}).lean();
      const byId = new Map(foods.map((f) => [String(f._id), f]));
      const profiles = new Map((await Profile.find({ userId: { $in: plans.map((p) => p.userId) } }).lean()).map((p) => [String(p.userId), p]));
      let changed = 0;
      let rebuilt = 0;
      for (const plan of plans) {
        const reshape = plan.status === 'draft' || plan.isDemo;
        const halfPieces = plan.days.some((d) => d.meals.some((m) => m.items.some((i) => {
          const f = byId.get(String(i.foodId));
          return f && isWholeOnly(f.servingDescription) && !Number.isInteger(i.servings);
        })));
        if (reshape && halfPieces) {
          const profile = profiles.get(String(plan.userId));
          const fresh = profile && plan.targets?.calories ? generateDietPlan({ foods, targets: plan.targets, profile, seed: plan.seed || 1 }) : null;
          if (fresh?.ok) {
            plan.days = fresh.plan.days;
            plan.weeklyCostPKR = fresh.plan.weeklyCostPKR;
            plan.warnings = (plan.warnings || []).filter((w) => !/unverified/i.test(w));
            await plan.save();
            changed += 1;
            rebuilt += 1;
            continue;
          }
        }
        const days = plan.toObject().days.map((d) => ({
          ...d,
          meals: d.meals.map((m) => ({
            ...m,
            items: m.items.map((i) => {
              const f = byId.get(String(i.foodId));
              if (!f) return i;
              const item = { ...i, serving: f.servingDescription, wholeOnly: isWholeOnly(f.servingDescription) };
              if (!reshape) return item;
              const servings = roundPortion(i.servings, f.servingDescription);
              return {
                ...item,
                servings,
                calories: Math.round(f.calories * servings),
                protein: Math.round(f.protein * servings),
                carbs: Math.round(f.carbs * servings),
                fat: Math.round(f.fat * servings),
                pricePKR: Math.round(f.pricePKR * servings),
              };
            }),
          })),
        }));
        if (reshape) {
          const recalced = recalcPlanDays(days);
          plan.days = recalced.days;
          plan.weeklyCostPKR = recalced.weeklyCostPKR;
        } else {
          plan.days = days;
        }
        plan.warnings = (plan.warnings || []).filter((w) => !/unverified/i.test(w));
        await plan.save();
        changed += 1;
      }
      return `${changed} plans updated, ${rebuilt} rebuilt with whole pieces`;
    },
  },
];

export async function runMaintenance() {
  for (const task of TASKS) {
    try {
      if (await Migration.exists({ key: task.key })) continue;
      const note = await task.run();
      await Migration.create({ key: task.key });
      console.log(`[maintenance] ${task.key}: ${note}`);
    } catch (e) {
      console.error(`[maintenance] ${task.key} failed: ${e.message}`);
    }
  }
}
