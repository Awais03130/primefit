import { Food } from '../models/index.js';
import { escapeRegex } from '../utils/http.js';
import { itemNutrition } from './nutrition.js';

function normalize(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Partial matches are weighted by how much of the text they cover, so a short
// alias such as "slice" cannot beat "whole wheat bread" for "slices of whole wheat bread".
function scoreMatch(food, q) {
  const names = [food.name, ...(food.aliases || [])].map(normalize);
  if (names.includes(q)) return 100;
  const qWords = q.split(' ');
  let best = 0;
  for (const n of names) {
    if (!n) continue;
    const short = Math.min(n.length, q.length);
    const long = Math.max(n.length, q.length);
    if (n.startsWith(q) || q.startsWith(n)) best = Math.max(best, 70 * (short / long));
    else if (n.includes(q) || q.includes(n)) best = Math.max(best, 50 * (short / long));
    const nWords = n.split(' ');
    best = Math.max(best, qWords.filter((w) => w.length > 2 && nWords.includes(w)).length * 15);
  }
  return best;
}

export async function findBestFood(rawName) {
  const q = normalize(rawName);
  if (!q) return null;
  const words = q.split(' ').filter((w) => w.length > 2);
  const patterns = [q, ...words].map((w) => new RegExp(escapeRegex(w), 'i'));
  const candidates = await Food.find({ $or: patterns.flatMap((p) => [{ name: p }, { aliases: p }]) })
    .limit(60)
    .lean();
  let best = null;
  let bestScore = 0;
  for (const f of candidates) {
    const s = scoreMatch(f, q) + (f.verified ? 2 : 0) - f.name.length * 0.05;
    if (s > bestScore) {
      bestScore = s;
      best = f;
    }
  }
  return bestScore >= 30 ? best : null;
}

export function toServings(food, quantity, unit) {
  if (unit === 'gram') return Math.round((quantity / food.servingGrams) * 100) / 100;
  return quantity;
}

// Turns Gemini's {name, quantity, unit} list into a preview with database nutrition.
export async function matchParsedItems(items) {
  const out = [];
  for (const it of items) {
    const food = await findBestFood(it.name);
    if (!food) {
      out.push({ parsedName: it.name, quantity: it.quantity, unit: it.unit, matched: false });
      continue;
    }
    const servings = toServings(food, it.quantity, it.unit);
    out.push({
      parsedName: it.name,
      quantity: it.quantity,
      unit: it.unit,
      matched: true,
      food: {
        _id: food._id,
        name: food.name,
        servingDescription: food.servingDescription,
        servingGrams: food.servingGrams,
        calories: food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat,
        verified: food.verified,
      },
      ...itemNutrition(food, servings),
    });
  }
  return out;
}
