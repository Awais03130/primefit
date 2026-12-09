import {
  ACTIVITY_MULTIPLIERS,
  GOAL_CALORIE_ADJUSTMENT,
  PROTEIN_PER_KG,
  FAT_SHARE_OF_CALORIES,
  LIMITS,
} from '../config/rules.js';
import { ageOn, karachiDay } from '../utils/time.js';

const REQUIRED_PROFILE_FIELDS = ['dob', 'sex', 'heightCm', 'weightKg', 'activity', 'goal', 'weeklyBudgetPKR', 'mealsPerDay'];

export function missingProfileFields(profile) {
  if (!profile) return REQUIRED_PROFILE_FIELDS;
  return REQUIRED_PROFILE_FIELDS.filter((f) => profile[f] === undefined || profile[f] === null || profile[f] === '');
}

export function bmr({ sex, weightKg, heightCm, age }) {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === 'female' ? base - 161 : base + 5;
}

export function macrosForCalories(calories, weightKg, goal) {
  const protein = Math.round(weightKg * PROTEIN_PER_KG[goal]);
  const fat = Math.round((calories * FAT_SHARE_OF_CALORIES) / 9);
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
  return { calories: Math.round(calories), protein, carbs, fat };
}

// Returns the list of broken limits for a calorie target (empty when safe).
export function limitViolations({ calories, sex, tdee }) {
  const reasons = [];
  const min = sex === 'female' ? LIMITS.minCaloriesFemale : LIMITS.minCaloriesMale;
  if (calories < min) reasons.push(`Target of ${Math.round(calories)} kcal is below the safe minimum of ${min} kcal.`);
  if (calories > LIMITS.maxCalories) reasons.push(`Target of ${Math.round(calories)} kcal is above the maximum of ${LIMITS.maxCalories} kcal.`);
  if (tdee && tdee - calories > tdee * LIMITS.maxDeficitShare) {
    reasons.push(`A deficit of ${Math.round(tdee - calories)} kcal is more than 25 percent of maintenance (${Math.round(tdee)} kcal).`);
  }
  return reasons;
}

// Calculates daily targets with Mifflin-St Jeor and applies the hard safety limits.
export function calculateTargets(profile, day = karachiDay()) {
  const missing = missingProfileFields(profile);
  if (missing.length) {
    return { ok: false, reasons: [`Complete your profile first. Missing: ${missing.join(', ')}.`] };
  }
  const age = ageOn(profile.dob, day);
  if (age < LIMITS.minAgeForAutoPlan) {
    return {
      ok: false,
      underAge: true,
      reasons: ['Members under 18 do not get an automatic plan. Your coach will prepare one manually.'],
    };
  }
  const b = bmr({ sex: profile.sex, weightKg: profile.weightKg, heightCm: profile.heightCm, age });
  const tdee = b * ACTIVITY_MULTIPLIERS[profile.activity];
  const calories = tdee + GOAL_CALORIE_ADJUSTMENT[profile.goal];
  const reasons = limitViolations({ calories, sex: profile.sex, tdee });
  const targets = macrosForCalories(calories, profile.weightKg, profile.goal);
  return { ok: reasons.length === 0, reasons, age, bmr: Math.round(b), tdee: Math.round(tdee), targets };
}

export function itemNutrition(food, servings) {
  const s = Number(servings) || 0;
  return {
    foodId: food._id,
    name: food.name,
    servings: Math.round(s * 100) / 100,
    calories: Math.round(food.calories * s),
    protein: Math.round(food.protein * s * 10) / 10,
    carbs: Math.round(food.carbs * s * 10) / 10,
    fat: Math.round(food.fat * s * 10) / 10,
  };
}

export function sumTotals(items) {
  const t = items.reduce(
    (acc, i) => ({
      calories: acc.calories + (i.calories || 0),
      protein: acc.protein + (i.protein || 0),
      carbs: acc.carbs + (i.carbs || 0),
      fat: acc.fat + (i.fat || 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
  return {
    calories: Math.round(t.calories),
    protein: Math.round(t.protein * 10) / 10,
    carbs: Math.round(t.carbs * 10) / 10,
    fat: Math.round(t.fat * 10) / 10,
  };
}

const RESTRICTION_TAG_RULES = {
  vegetarian: (f) => f.dietTags.includes('vegetarian'),
  'no beef': (f) => !f.dietTags.includes('contains-beef'),
  'dairy-free': (f) => !f.dietTags.includes('contains-dairy'),
  'nut allergy': (f) => !f.dietTags.includes('contains-nuts'),
};

export function foodAllowed(food, restrictions = [], custom = []) {
  for (const r of restrictions) {
    const rule = RESTRICTION_TAG_RULES[r];
    if (rule && !rule(food)) return false;
  }
  const haystack = [food.name, ...(food.aliases || [])].join(' ').toLowerCase();
  return !custom.some((c) => c && haystack.includes(String(c).toLowerCase().trim()));
}
