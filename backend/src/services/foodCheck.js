// Checks a food's numbers before it is saved, so a typing mistake never reaches a meal log
// or a diet plan. Calories must match protein, carbs and fat (4, 4 and 9 kcal per gram),
// and no serving can hold more nutrients or energy than its own weight allows.
const KCAL_PER_GRAM = { protein: 4, carbs: 4, fat: 9 };

export function caloriesFromMacros({ protein = 0, carbs = 0, fat = 0 }) {
  return protein * KCAL_PER_GRAM.protein + carbs * KCAL_PER_GRAM.carbs + fat * KCAL_PER_GRAM.fat;
}

/** Returns a list of problems in plain words. An empty list means the numbers look right. */
export function checkFoodNumbers(food) {
  const problems = [];
  const grams = Number(food.servingGrams);
  const calories = Number(food.calories);
  const protein = Number(food.protein);
  const carbs = Number(food.carbs);
  const fat = Number(food.fat);
  const values = { grams, calories, protein, carbs, fat };
  for (const [key, v] of Object.entries(values)) {
    if (!Number.isFinite(v) || v < 0) problems.push(`${key === 'grams' ? 'Serving weight' : key[0].toUpperCase() + key.slice(1)} must be a number of 0 or more.`);
  }
  if (problems.length) return problems;

  if (grams < 1 || grams > 1500) problems.push('Serving weight should be between 1 and 1,500 g.');
  if (protein + carbs + fat > grams * 1.02) {
    problems.push(`Protein, carbs and fat add up to ${Math.round(protein + carbs + fat)} g, more than the ${Math.round(grams)} g serving.`);
  }
  if (calories > grams * 9.1) {
    problems.push(`${Math.round(calories)} kcal is more than ${Math.round(grams)} g of any food can hold (even pure fat is 9 kcal per gram).`);
  }
  const expected = caloriesFromMacros({ protein, carbs, fat });
  const allowed = Math.max(20, calories * 0.15);
  if (Math.abs(calories - expected) > allowed) {
    problems.push(
      `Calories do not match protein, carbs and fat. ${round1(protein)} g protein, ${round1(carbs)} g carbs and ${round1(fat)} g fat come to about ${Math.round(expected)} kcal, but ${Math.round(calories)} kcal was entered.`,
    );
  }
  return problems;
}

const round1 = (n) => Math.round(n * 10) / 10;
