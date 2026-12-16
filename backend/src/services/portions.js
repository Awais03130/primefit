// Portion sizes people actually eat. Foods counted in pieces (a roti, an egg, a samosa) are
// served in whole numbers. Foods measured by bowl, cup, glass, plate or weight can also be
// served in halves.
const MEASURED = /\b(bowls?|cups?|glass(es)?|plates?|share|g|kg|ml|tbsp|tsp|handful|serving)\b/i;

export function isWholeOnly(servingDescription) {
  const d = String(servingDescription || '').trim();
  if (!d) return false;
  if (d.includes('+')) return true; // a set like "1 bowl + 1 naan"
  return !MEASURED.test(d);
}

export const portionStep = (servingDescription) => (isWholeOnly(servingDescription) ? 1 : 0.5);

// Rounds a portion to the nearest allowed amount, never below the smallest one.
export function roundPortion(servings, servingDescription) {
  const step = portionStep(servingDescription);
  const n = Number(servings);
  if (!Number.isFinite(n) || n <= 0) return step;
  return Math.max(step, Math.round(n / step) * step);
}
