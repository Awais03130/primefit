import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bmr, calculateTargets, limitViolations, foodAllowed } from '../src/services/nutrition.js';
import { nextTarget } from '../src/services/workout.js';
import { scoreSignals, levelFor } from '../src/services/risk.js';
import { generateDietPlan } from '../src/services/dietGenerator.js';
import { addDays, karachiDay, lastNDays } from '../src/utils/time.js';

const foods = JSON.parse(readFileSync(new URL('../seed/foods.json', import.meta.url))).map((f, i) => ({ ...f, _id: `f${i}` }));
const dobForAge = (age) => new Date(Date.UTC(new Date().getUTCFullYear() - age - 1, 0, 1));

test('Mifflin-St Jeor BMR for male and female', () => {
  assert.equal(bmr({ sex: 'male', weightKg: 80, heightCm: 180, age: 30 }), 10 * 80 + 6.25 * 180 - 5 * 30 + 5);
  assert.equal(bmr({ sex: 'female', weightKg: 60, heightCm: 165, age: 25 }), 10 * 60 + 6.25 * 165 - 5 * 25 - 161);
});

test('targets follow the documented macro rules', () => {
  const r = calculateTargets({ dob: dobForAge(30), sex: 'male', heightCm: 180, weightKg: 80, activity: 'moderate', goal: 'maintain', weeklyBudgetPKR: 10000, mealsPerDay: 3 });
  assert.equal(r.ok, true);
  assert.equal(r.targets.protein, Math.round(80 * 1.6));
  assert.equal(r.targets.fat, Math.round((r.targets.calories * 0.25) / 9));
});

test('hard limits refuse unsafe targets', () => {
  assert.ok(limitViolations({ calories: 1400, sex: 'male', tdee: 1800 }).length > 0);
  assert.ok(limitViolations({ calories: 1150, sex: 'female', tdee: 1400 }).length > 0);
  assert.ok(limitViolations({ calories: 4100, sex: 'male', tdee: 3800 }).length > 0);
  assert.ok(limitViolations({ calories: 2000, sex: 'male', tdee: 2800 }).some((r) => r.includes('25 percent')));
  assert.equal(limitViolations({ calories: 2300, sex: 'male', tdee: 2800 }).length, 0);
});

test('a small sedentary woman losing weight is refused', () => {
  const r = calculateTargets({ dob: dobForAge(40), sex: 'female', heightCm: 150, weightKg: 50, activity: 'sedentary', goal: 'lose', weeklyBudgetPKR: 8000, mealsPerDay: 3 });
  assert.equal(r.ok, false);
});

test('members under 18 get no automatic plan', () => {
  const r = calculateTargets({ dob: dobForAge(16), sex: 'male', heightCm: 170, weightKg: 60, activity: 'active', goal: 'gain', weeklyBudgetPKR: 8000, mealsPerDay: 3 });
  assert.equal(r.ok, false);
  assert.equal(r.underAge, true);
});

test('progressive overload: increase after two sessions at the top of the range', () => {
  const top = { sets: [{ reps: 12, weightKg: 60 }, { reps: 12, weightKg: 60 }] };
  assert.deepEqual(nextTarget({ sessions: [top, top], repMin: 8, repMax: 12, type: 'upper' }), { weightKg: 62.5, reps: 8, flag: null, rule: 'increase' });
  assert.equal(nextTarget({ sessions: [top, top], repMin: 8, repMax: 12, type: 'lower' }).weightKg, 65);
});

test('progressive overload: stalled after two failed sessions, otherwise one more rep', () => {
  const fail = { sets: [{ reps: 6, weightKg: 60 }, { reps: 5, weightKg: 60 }] };
  const r = nextTarget({ sessions: [fail, fail], repMin: 8, repMax: 12, type: 'upper' });
  assert.equal(r.flag, 'stalled');
  assert.equal(r.weightKg, 60);
  const mid = { sets: [{ reps: 9, weightKg: 60 }, { reps: 9, weightKg: 60 }] };
  assert.deepEqual(nextTarget({ sessions: [mid], repMin: 8, repMax: 12, type: 'upper' }), { weightKg: 60, reps: 10, flag: null, rule: 'add_rep' });
});

test('risk score combines the documented signals and caps at 100', () => {
  const today = karachiDay();
  const prev = lastNDays(14, addDays(today, -14));
  const att = new Set(prev.slice(0, 10)); // 10 visits before, 0 in last 14 days
  const r = scoreSignals({ today, historyStart: addDays(today, -60), attendanceDays: att, mealDays: new Set(), dayCalories: new Map(), targetCalories: 2200, membershipActive: true });
  // 40 visits + 20 no check-in + 25 meal logs + 25 adherence = 110 -> capped
  assert.equal(r.score, 100);
  assert.equal(r.level, 'high');
  assert.ok(r.reasons.length >= 3);
});

test('new members with under 14 days are not scored', () => {
  const today = karachiDay();
  const r = scoreSignals({ today, historyStart: addDays(today, -5), attendanceDays: new Set(), mealDays: new Set(), dayCalories: new Map(), targetCalories: null, membershipActive: true });
  assert.equal(r.level, 'not_scored');
});

test('risk levels', () => {
  assert.equal(levelFor(60), 'high');
  assert.equal(levelFor(30), 'medium');
  assert.equal(levelFor(29), 'low');
});

test('restrictions filter foods', () => {
  const nihari = foods.find((f) => f.name === 'Beef nihari');
  const daal = foods.find((f) => f.name === 'Daal masoor');
  assert.equal(foodAllowed(nihari, ['no beef']), false);
  assert.equal(foodAllowed(daal, ['vegetarian']), true);
  assert.equal(foodAllowed(foods.find((f) => f.name === 'Karela'), [], ['karela']), false);
});

test('diet generator is deterministic and respects the window, budget and repeats', () => {
  const profile = { mealsPerDay: 4, weeklyBudgetPKR: 12000, restrictions: ['no beef'], customRestrictions: [] };
  const targets = { calories: 2400, protein: 150, carbs: 300, fat: 67 };
  const a = generateDietPlan({ foods, targets, profile, seed: 42 });
  const b = generateDietPlan({ foods, targets, profile, seed: 42 });
  assert.equal(a.ok, true);
  assert.deepEqual(a.plan.days, b.plan.days);
  assert.ok(a.plan.weeklyCostPKR <= 12000);
  const mains = {};
  for (const d of a.plan.days) {
    assert.ok(Math.abs(d.totals.calories - 2400) <= 2400 * 0.05, `day ${d.day} calories ${d.totals.calories}`);
    assert.ok(d.totals.protein >= 150 * 0.9, `day ${d.day} protein ${d.totals.protein}`);
    for (const m of d.meals) for (const it of m.items) {
      const f = foods.find((x) => String(x._id) === String(it.foodId));
      assert.ok(!f.dietTags.includes('contains-beef'));
      if (f.isMainDish && ['lunch', 'dinner'].includes(m.mealType)) mains[f.name] = (mains[f.name] || 0) + 1;
    }
  }
  assert.ok(Object.values(mains).every((n) => n <= 2));
});

test('diet generator reports the lowest feasible cost when the budget is too small', () => {
  const profile = { mealsPerDay: 3, weeklyBudgetPKR: 800, restrictions: [], customRestrictions: [] };
  const r = generateDietPlan({ foods, targets: { calories: 2500, protein: 150, carbs: 300, fat: 70 }, profile, seed: 7 });
  assert.equal(r.ok, false);
  assert.ok(r.lowestFeasibleCostPKR > 800);
});

test('pieces are served whole, bowls and cups can be halves', async () => {
  const { isWholeOnly, roundPortion } = await import('../src/services/portions.js');
  for (const d of ['1 roti', '1 egg', '2 pieces', '1 medium', '10 almonds', '2-egg omelette', '1 bowl + 1 naan']) assert.equal(isWholeOnly(d), true, d);
  for (const d of ['1 bowl', '1 cup cooked', '1 glass (250 ml)', '100 g', '1 tbsp', 'half plate', '½ cup']) assert.equal(isWholeOnly(d), false, d);
  assert.equal(roundPortion(1.5, '1 roti'), 2);
  assert.equal(roundPortion(0.4, '1 roti'), 1);
  assert.equal(roundPortion(1.4, '1 bowl'), 1.5);
});

test('diet plans use whole pieces and whole-number grams', () => {
  const profile = { sex: 'male', restrictions: [], customRestrictions: [], mealsPerDay: 4, weeklyBudgetPKR: 14000 };
  for (const seed of [3, 11, 29]) {
    const r = generateDietPlan({ foods, targets: { calories: 2600, protein: 160, carbs: 300, fat: 75 }, profile, seed });
    assert.equal(r.ok, true);
    for (const d of r.plan.days) {
      for (const k of ['calories', 'protein', 'carbs', 'fat']) assert.ok(Number.isInteger(d.totals[k]), `${k} ${d.totals[k]}`);
      for (const m of d.meals) for (const it of m.items) {
        if (it.wholeOnly) assert.ok(Number.isInteger(it.servings), `${it.name} ${it.servings}`);
        else assert.ok(Number.isInteger(it.servings * 2), `${it.name} ${it.servings}`);
        assert.ok(Number.isInteger(it.protein), `${it.name} protein ${it.protein}`);
      }
    }
  }
});

test('the food check passes every seed food and catches typing mistakes', async () => {
  const { checkFoodNumbers } = await import('../src/services/foodCheck.js');
  for (const f of foods) assert.deepEqual(checkFoodNumbers(f), [], f.name);
  const roti = foods.find((f) => f.name === 'Roti (chapati)');
  assert.ok(checkFoodNumbers({ ...roti, calories: 1200 }).length > 0, 'ten times the calories');
  assert.ok(checkFoodNumbers({ ...roti, protein: 35 }).length > 0, 'protein typed with an extra digit');
  assert.ok(checkFoodNumbers({ ...roti, servingGrams: 4 }).length > 0, 'serving lighter than its nutrients');
});
