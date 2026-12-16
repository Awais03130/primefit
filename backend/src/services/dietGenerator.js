// Rule-based 7-day diet plan generator. Deterministic for a given seed. Never calls an LLM.
import { MEAL_SPLITS, PLAN_TOLERANCE, PLAN_MENU } from '../config/rules.js';
import { foodAllowed } from './nutrition.js';
import { isWholeOnly, portionStep } from './portions.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Which foods can fill each slot of each meal. "menu" names come from PLAN_MENU in config/rules.js;
// "cats" is the fallback when fewer than two menu foods are available.
const SLOTS = {
  breakfast: [
    { slot: 'base', menu: 'breakfastBase', cats: ['bread', 'breakfast_cereal'], start: 1 },
    { slot: 'protein', menu: 'breakfastProtein', cats: ['egg', 'dairy', 'protein'], start: 1 },
    { slot: 'extra', menu: 'breakfastExtra', cats: ['drink', 'fruit'], start: 1, optional: true },
  ],
  lunch: [
    { slot: 'main', main: true, cats: ['daal', 'sabzi', 'chicken', 'mutton', 'beef', 'fish', 'kebab', 'rice_dish'], start: 1 },
    { slot: 'base', menu: 'mainBase', cats: ['bread', 'rice'], start: 1 },
    { slot: 'side', menu: 'side', cats: ['salad', 'dairy'], start: 1, optional: true },
  ],
  dinner: [
    { slot: 'main', main: true, cats: ['daal', 'sabzi', 'chicken', 'mutton', 'beef', 'fish', 'kebab', 'rice_dish'], start: 1 },
    { slot: 'base', menu: 'mainBase', cats: ['bread', 'rice'], start: 1 },
    { slot: 'side', menu: 'side', cats: ['salad', 'dairy'], start: 1, optional: true },
  ],
  snack: [{ slot: 'snack', menu: 'snack', cats: ['fruit', 'dairy', 'protein', 'nuts'], start: 1 }],
};

function buildPools(foods) {
  const byName = new Map(foods.map((f) => [f.name, f]));
  const byCat = new Map();
  for (const f of foods) {
    if (!byCat.has(f.category)) byCat.set(f.category, []);
    byCat.get(f.category).push(f);
  }
  const pools = {};
  for (const [mealType, slots] of Object.entries(SLOTS)) {
    pools[mealType] = slots.map((s) => {
      let pool = [];
      if (s.main) {
        pool = s.cats.flatMap((c) => byCat.get(c) || []).filter((f) => f.isMainDish && (f.fat * 9) / Math.max(f.calories, 1) <= PLAN_MENU.maxMainFatShare);
      } else {
        pool = (PLAN_MENU[s.menu] || []).map((n) => byName.get(n)).filter(Boolean);
        if (pool.length < 2) pool = s.cats.flatMap((c) => byCat.get(c) || []);
      }
      return { ...s, pool };
    });
  }
  let boost = PLAN_MENU.booster.map((n) => byName.get(n)).filter(Boolean);
  if (boost.length < 2) boost = foods.filter((f) => f.protein * 4 >= f.calories * 0.3);
  return { pools, boost };
}

// Pieces (roti, eggs) move in whole steps, bowls and cups in halves. See portions.js.
const stepOf = (food) => portionStep(food.servingDescription);
const MAX_SERV = { base: 4, main: 2.5, protein: 4, side: 1.5, extra: 1.5, snack: 3, boost: 4 };

const MODES = [
  { name: 'balanced', costWeight: 0.3 },
  { name: 'budget', costWeight: 1.5 },
  { name: 'cheapest', costWeight: 6 },
];

function nutr(food, servings) {
  return {
    calories: food.calories * servings,
    protein: food.protein * servings,
    carbs: food.carbs * servings,
    fat: food.fat * servings,
    price: food.pricePKR * servings,
  };
}

function totalsOf(items) {
  return items.reduce(
    (t, it) => {
      const n = nutr(it.food, it.servings);
      t.calories += n.calories;
      t.protein += n.protein;
      t.carbs += n.carbs;
      t.fat += n.fat;
      t.price += n.price;
      return t;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0, price: 0 },
  );
}

function pickFood(pool, { rand, costWeight, usage, slot }) {
  let best = null;
  let bestScore = -Infinity;
  for (const f of pool) {
    if (slot === 'main' && f.isMainDish && (usage.get(String(f._id)) || 0) >= PLAN_TOLERANCE.maxMainDishRepeats) continue;
    const kcal = Math.max(f.calories, 1);
    const proteinDensity = (f.protein * 4) / kcal; // share of calories from protein
    const costPerKcal = f.pricePKR / kcal; // PKR per kcal
    const used = usage.get(String(f._id)) || 0;
    const score = proteinDensity * 2 - costPerKcal * costWeight + rand() * 0.9 - used * 0.35;
    if (score > bestScore) {
      bestScore = score;
      best = f;
    }
  }
  return best;
}

function clampServ(x, slot, food) {
  const step = stepOf(food);
  const max = Math.max(step, Math.floor((MAX_SERV[slot] || 3) / step) * step);
  return Math.min(max, Math.max(step, Math.round(x / step) * step));
}

// Scale a meal's adjustable items toward its calorie target.
function scaleMeal(items, target) {
  const t = totalsOf(items).calories;
  if (t <= 0) return;
  const factor = target / t;
  for (const it of items) {
    if (it.slot === 'extra' || it.slot === 'side') continue;
    it.servings = clampServ(it.servings * factor, it.slot, it.food);
  }
}

function isFeasible(t, targets) {
  return (
    Math.abs(t.calories - targets.calories) <= targets.calories * PLAN_TOLERANCE.calorieWindow &&
    t.protein >= targets.protein * PLAN_TOLERANCE.minProteinShare
  );
}

// Objective with a small safety margin inside the allowed window.
function objective(t, targets) {
  const calGap = Math.max(0, Math.abs(t.calories - targets.calories) - targets.calories * (PLAN_TOLERANCE.calorieWindow - 0.01));
  const proteinGap = Math.max(0, targets.protein * (PLAN_TOLERANCE.minProteinShare + 0.02) - t.protein);
  return (calGap / targets.calories) * 10 + (proteinGap / targets.protein) * 10 + Math.abs(t.calories - targets.calories) / targets.calories * 0.05;
}

// Local search: try every one-step portion change (a whole piece or half a bowl) (and dropping optional extras) and keep the
// best improving move until the day lands inside the calorie window with enough protein.
function adjustDay(meals, targets, boost = []) {
  const removable = new Set(['extra', 'side', 'boost']);
  const lean = [...boost].sort((a, b) => b.protein / Math.max(b.calories, 1) - a.protein / Math.max(a.calories, 1)).slice(0, 5);
  for (let iter = 0; iter < 80; iter += 1) {
    const all = meals.flatMap((m) => m.items);
    const current = totalsOf(all);
    const f0 = objective(current, targets);
    if (f0 < 0.01 && isFeasible(current, targets)) return true;
    let best = null;
    for (const m of meals) {
      for (const it of m.items) {
        const step = stepOf(it.food);
        for (const delta of [step, -step]) {
          const next = it.servings + delta;
          if (next < step || next > (MAX_SERV[it.slot] || 3)) continue;
          it.servings = next;
          const f = objective(totalsOf(all), targets);
          it.servings -= delta;
          if (!best || f < best.f) best = { f, apply: () => { it.servings = next; } };
        }
        if (removable.has(it.slot)) {
          const rest = all.filter((x) => x !== it);
          const f = objective(totalsOf(rest), targets);
          if (!best || f < best.f) best = { f, apply: () => { m.items = m.items.filter((x) => x !== it); } };
        }
      }
    }
    // When protein is short, also try adding a lean protein food to the smallest meal.
    if (current.protein < targets.protein * (PLAN_TOLERANCE.minProteinShare + 0.02) && lean.length) {
      const smallest = [...meals].sort((a, b) => totalsOf(a.items).calories - totalsOf(b.items).calories)[0];
      for (const food of lean) {
        if (all.some((x) => x.food === food)) continue;
        const extra = { food, servings: 1, slot: 'boost' };
        const f = objective(totalsOf([...all, extra]), targets);
        if (!best || f < best.f) best = { f, apply: () => { smallest.items.push(extra); } };
      }
    }
    if (!best || best.f >= f0 - 1e-9) break;
    best.apply();
  }
  return isFeasible(totalsOf(meals.flatMap((m) => m.items)), targets);
}

function dayScore(meals, targets) {
  const t = totalsOf(meals.flatMap((m) => m.items));
  const calDev = Math.abs(t.calories - targets.calories) / targets.calories;
  const proteinShort = Math.max(0, PLAN_TOLERANCE.minProteinShare - t.protein / targets.protein);
  return calDev + proteinShort * 2;
}

function buildDay({ pools, boost, split, targets, rand, costWeight, usage }) {
  const meals = [];
  const mainsToday = new Set();
  for (const part of split) {
    const target = targets.calories * part.share;
    const items = [];
    for (const s of pools[part.type]) {
      if (s.optional && rand() < 0.35) continue;
      // A rice dish already includes its base, so skip bread or rice for that meal.
      if (s.slot === 'base' && items.some((it) => it.slot === 'main' && it.food.category === 'rice_dish')) continue;
      if (!s.pool.length) continue;
      const taken = new Set(items.map((it) => String(it.food._id)));
      const food = pickFood(
        s.pool.filter((f) => !taken.has(String(f._id)) && !(s.slot === 'main' && mainsToday.has(String(f._id)))),
        { rand, costWeight, usage, slot: s.slot },
      );
      if (!food) continue;
      if (s.slot === 'main') mainsToday.add(String(food._id));
      items.push({ food, servings: clampServ(s.start, s.slot, food), slot: s.slot });
    }
    scaleMeal(items, target);
    meals.push({ mealType: part.type, targetCalories: Math.round(target), items });
  }
  const ok = adjustDay(meals, targets, boost);
  return { meals, ok };
}

function buildPlan(foods, { targets, mealsPerDay, seed, costWeight }) {
  const rand = mulberry32(seed);
  const split = MEAL_SPLITS[mealsPerDay] || MEAL_SPLITS[3];
  const { pools, boost } = buildPools(foods);
  const usage = new Map();
  const days = [];
  let feasible = true;

  for (let d = 1; d <= 7; d += 1) {
    // Up to 12 attempts per day; keep the first that lands in the window, else the closest.
    let best = null;
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const built = buildDay({ pools, boost, split, targets, rand, costWeight, usage });
      const score = dayScore(built.meals, targets);
      if (!best || (built.ok && !best.ok) || (built.ok === best.ok && score < best.score)) best = { ...built, score };
      if (built.ok) break;
    }
    if (!best.ok) feasible = false;
    for (const m of best.meals) {
      for (const it of m.items) {
        const k = String(it.food._id);
        usage.set(k, (usage.get(k) || 0) + (it.slot === 'main' && it.food.isMainDish ? 1 : 0.3));
      }
    }
    days.push({ day: d, meals: best.meals });
  }
  return { days, feasible };
}

function serialize(days) {
  let weekly = 0;
  const outDays = days.map(({ day, meals }) => {
    const outMeals = meals.map((m) => ({
      mealType: m.mealType,
      targetCalories: m.targetCalories,
      items: m.items.map((it) => {
        const n = nutr(it.food, it.servings);
        return {
          foodId: it.food._id,
          name: it.food.name,
          serving: it.food.servingDescription,
          wholeOnly: isWholeOnly(it.food.servingDescription),
          servings: it.servings,
          calories: Math.round(n.calories),
          protein: Math.round(n.protein),
          carbs: Math.round(n.carbs),
          fat: Math.round(n.fat),
          pricePKR: Math.round(n.price),
        };
      }),
    }));
    const t = totalsOf(meals.flatMap((m) => m.items));
    weekly += t.price;
    return {
      day,
      meals: outMeals,
      totals: {
        calories: Math.round(t.calories),
        protein: Math.round(t.protein),
        carbs: Math.round(t.carbs),
        fat: Math.round(t.fat),
        pricePKR: Math.round(t.price),
      },
    };
  });
  return { days: outDays, weeklyCostPKR: Math.round(weekly) };
}

export function recalcPlanDays(days) {
  let weekly = 0;
  const out = days.map((d) => {
    const items = d.meals.flatMap((m) => m.items);
    const totals = items.reduce(
      (t, i) => ({
        calories: t.calories + (i.calories || 0),
        protein: t.protein + (i.protein || 0),
        carbs: t.carbs + (i.carbs || 0),
        fat: t.fat + (i.fat || 0),
        pricePKR: t.pricePKR + (i.pricePKR || 0),
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0, pricePKR: 0 },
    );
    weekly += totals.pricePKR;
    return {
      ...d,
      totals: {
        calories: Math.round(totals.calories),
        protein: Math.round(totals.protein),
        carbs: Math.round(totals.carbs),
        fat: Math.round(totals.fat),
        pricePKR: Math.round(totals.pricePKR),
      },
    };
  });
  return { days: out, weeklyCostPKR: Math.round(weekly) };
}

/**
 * Generate a plan. Tries balanced, then budget, then cheapest food choices.
 * Returns { ok, plan } or { ok:false, reason, lowestFeasibleCostPKR }.
 */
export function generateDietPlan({ foods, targets, profile, seed = 1 }) {
  const usable = foods.filter(
    (f) => foodAllowed(f, profile.restrictions || [], profile.customRestrictions || []) && !['sweet', 'fast_food', 'condiment', 'snack'].includes(f.category),
  );
  if (usable.length < 15) {
    return { ok: false, reason: 'Not enough foods match your restrictions to build a plan. Ask your coach to add foods.' };
  }
  const budget = Number(profile.weeklyBudgetPKR) || 0;
  let cheapest = null;
  for (const mode of MODES) {
    const built = buildPlan(usable, { targets, mealsPerDay: profile.mealsPerDay, seed, costWeight: mode.costWeight });
    const out = serialize(built.days);
    const candidate = { ...out, feasible: built.feasible, mode: mode.name };
    if (!cheapest || out.weeklyCostPKR < cheapest.weeklyCostPKR) cheapest = candidate;
    if (out.weeklyCostPKR <= budget) {
      return { ok: true, plan: candidate };
    }
  }
  return {
    ok: false,
    reason: `No plan fits a weekly budget of PKR ${budget.toLocaleString('en-PK')}. The lowest feasible weekly cost is PKR ${cheapest.weeklyCostPKR.toLocaleString('en-PK')}.`,
    lowestFeasibleCostPKR: cheapest.weeklyCostPKR,
  };
}
