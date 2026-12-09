// All business-rule numbers live here so the coach or owner can review them in one place.
// Values follow section 6 of the requirements.

export const ACTIVITY_MULTIPLIERS = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
};

export const GOAL_CALORIE_ADJUSTMENT = { lose: -500, maintain: 0, gain: 300 };
export const PROTEIN_PER_KG = { lose: 2.0, maintain: 1.6, gain: 1.8 };
export const FAT_SHARE_OF_CALORIES = 0.25;

export const LIMITS = {
  minCaloriesMale: 1500,
  minCaloriesFemale: 1200,
  maxCalories: 4000,
  maxDeficitShare: 0.25,
  minAgeForAutoPlan: 18,
};

export const PROFILE_BOUNDS = {
  minAge: 16,
  maxAge: 70,
  minHeightCm: 120,
  maxHeightCm: 230,
  minWeightKg: 30,
  maxWeightKg: 250,
};

// Meal split by meals per day. Snacks are 10 percent each and the main meals shrink proportionally.
export const MEAL_SPLITS = {
  3: [
    { type: 'breakfast', share: 0.3 },
    { type: 'lunch', share: 0.4 },
    { type: 'dinner', share: 0.3 },
  ],
  4: [
    { type: 'breakfast', share: 0.27 },
    { type: 'snack', share: 0.1 },
    { type: 'lunch', share: 0.36 },
    { type: 'dinner', share: 0.27 },
  ],
  5: [
    { type: 'breakfast', share: 0.24 },
    { type: 'snack', share: 0.1 },
    { type: 'lunch', share: 0.32 },
    { type: 'snack', share: 0.1 },
    { type: 'dinner', share: 0.24 },
  ],
};

// Everyday foods the generator prefers for each meal slot. If fewer than two of these exist
// (for example after the owner renames foods) the generator falls back to whole categories.
export const PLAN_MENU = {
  breakfastBase: ['Roti (chapati)', 'Plain paratha', 'Whole wheat bread slice', 'Oats porridge', 'Oats with milk', 'Daliya', 'Aloo paratha'],
  breakfastProtein: ['Boiled egg', 'Omelette', 'Egg bhurji', 'Masala omelette', 'Yogurt', 'Low fat yogurt', 'Greek yogurt', 'Paneer', 'Egg whites'],
  breakfastExtra: ['Doodh patti chai', 'Chai without sugar', 'Milk', 'Low fat milk', 'Banana', 'Apple', 'Kinnow', 'Green tea'],
  mainBase: ['Roti (chapati)', 'Tandoori roti', 'Plain rice', 'Brown rice', 'Zeera rice', 'Naan'],
  side: ['Kachumber salad', 'Green salad', 'Raita', 'Yogurt', 'Low fat yogurt'],
  snack: ['Banana', 'Apple', 'Kinnow', 'Guava', 'Fruit chaat', 'Yogurt', 'Greek yogurt', 'Low fat yogurt', 'Bhunay chanay', 'Boiled chickpeas', 'Almonds', 'Peanuts', 'Boiled egg', 'Whey protein', 'Chana salad', 'Low fat milk', 'Dates'],
  booster: ['Boiled egg', 'Egg whites', 'Greek yogurt', 'Low fat yogurt', 'Whey protein', 'Boiled chicken breast', 'Grilled chicken breast', 'Bhunay chanay', 'Low fat milk', 'Paneer', 'Chicken tikka salad', 'Canned tuna'],
  maxMainFatShare: 0.6, // skip very fatty mains such as paye when generating
};

export const PLAN_TOLERANCE = {
  calorieWindow: 0.05, // each day within 5 percent of target
  minProteinShare: 0.9, // at least 90 percent of protein target
  maxMainDishRepeats: 2, // per 7 days
};

export const PROGRESSION = {
  upperIncrementKg: 2.5,
  lowerIncrementKg: 5,
  sessionsToConfirm: 2,
};

export const RISK = {
  visitDropHigh: { threshold: 0.5, points: 40 },
  visitDropMedium: { min: 0.25, points: 20 },
  noVisitDays: { days: 7, points: 20 },
  mealLogsLow: { maxDays: 2, points: 25 },
  mealLogsMedium: { minDays: 3, maxDays: 4, points: 10 },
  adherenceLow: { maxShare: 0.5, points: 25 },
  adherenceMedium: { maxShare: 0.7, points: 10 },
  adherenceWindow: 0.15,
  minHistoryDays: 14,
  levels: { high: 60, medium: 30 },
};

export const RATE_LIMITS = {
  authPer15Min: 10,
  codeChecksPer15Min: 20,
  parsesPerHour: 30,
  chatPerHour: 40,
};

// Email codes for sign-up, sign-in on a new browser and password reset.
export const AUTH_CODES = {
  length: 6,
  validMinutes: 10,
  maxWrongTries: 5,
  resendAfterSeconds: 60,
  maxSendsPerHour: 5,
  // A browser stays trusted while it is used at least once in this many days.
  trustedDeviceDays: 90,
  maxTrustedDevices: 10,
};

export const DISCLAIMER = 'This plan is a general guide approved by your coach. It is not medical advice.';
