// Fixes found when the food list was checked against USDA FoodData Central on 17 Dec 2026.
// Applied to seed/foods.json and, once, to the live food list at start-up (by food name).
export const FOOD_CORRECTIONS = [
  // A medium sapodilla weighs about 170 g (USDA: 83 kcal per 100 g).
  { name: 'Chikoo', set: { servingGrams: 170, calories: 141, protein: 0.7, carbs: 34, fat: 1.9 } },
  // Mandarin family, 53 kcal per 100 g (USDA tangerine).
  { name: 'Kinnow', set: { calories: 69, protein: 1.1, carbs: 17, fat: 0.4 } },
  // Boiled sweet corn kernels, 96 kcal per 100 g (USDA). Carbs without fibre.
  { name: 'Corn on the cob', set: { calories: 144, protein: 5.1, carbs: 28, fat: 2.3 } },
  // 50 g of roasted chickpeas is about half a cup, not a full cup.
  { name: 'Bhunay chanay', set: { servingDescription: '½ cup' } },
  // 100 g of ice cream is a small cup, not a full measuring cup.
  { name: 'Ice cream', set: { servingDescription: '1 small cup (100 g)' } },
  // A vegetable, listed with fruit by mistake.
  { name: 'Sweet potato', set: { category: 'sabzi' } },
];
