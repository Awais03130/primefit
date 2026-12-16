// Portions in the words people use: "2 roti", "1½ bowls", "150 g".
// Pieces (roti, eggs, samosas) are whole; bowls, cups, glasses and grams can be halves.
// Same rule as the API (backend/src/services/portions.js).
const MEASURED = /\b(bowls?|cups?|glass(es)?|plates?|share|g|kg|ml|tbsp|tsp|handful|serving)\b/i;

export function isWholeOnly(serving) {
  const d = String(serving || '').trim();
  if (!d) return false;
  if (d.includes('+')) return true;
  return !MEASURED.test(d);
}

export const portionStep = (serving) => (isWholeOnly(serving) ? 1 : 0.5);

const FRACTIONS = { 0.25: '¼', 0.5: '½', 0.75: '¾' };

/** 1.5 -> "1½", 0.5 -> "½", 2 -> "2". */
export function amount(n) {
  const x = Math.round(Number(n) * 4) / 4;
  if (!Number.isFinite(x)) return '–';
  const whole = Math.floor(x);
  const part = FRACTIONS[x - whole];
  if (!part) return String(Math.round(x * 10) / 10);
  return whole ? `${whole}${part}` : part;
}

const PLURAL = {
  bowl: 'bowls', cup: 'cups', glass: 'glasses', plate: 'plates', slice: 'slices', piece: 'pieces', egg: 'eggs',
  roll: 'rolls', burger: 'burgers', sandwich: 'sandwiches', bar: 'bars', scoop: 'scoops', can: 'cans', steak: 'steaks',
  breast: 'breasts', cob: 'cobs', bun: 'buns', paratha: 'parathas', puri: 'puris', kulcha: 'kulchas',
  samosa: 'samosas', kebab: 'kebabs', kabab: 'kababs', tbsp: 'tbsp', tsp: 'tsp', handful: 'handfuls', pack: 'packs',
};

/**
 * Amount of a food in its own unit. servings x "1 roti" -> "2 roti"; 1.5 x "1 bowl" -> "1½ bowls";
 * 1.5 x "100 g" -> "150 g". Falls back to "1½ servings" when the portion is unknown.
 */
export function portionText(servings, serving) {
  const s = Number(servings) || 0;
  const desc = String(serving || '').trim();
  const m = desc.match(/^(\d+(?:\.\d+)?|½)\s+(.*)$/);
  if (!desc || !m || desc.includes('+')) {
    if (desc && s === 1) return desc;
    if (desc) return `${amount(s)} × ${desc}`;
    return `${amount(s)} ${s === 1 ? 'serving' : 'servings'}`;
  }
  const base = m[1] === '½' ? 0.5 : Number(m[1]);
  const total = base * s;
  let rest = m[2];
  if (total > 1) {
    // Pluralise the first unit word: "1 cup cooked" -> "2 cups cooked", "1 leg piece" -> "2 leg pieces".
    let done = false;
    rest = rest.replace(/[a-z]+/gi, (word) => {
      const plural = !done && PLURAL[word.toLowerCase()];
      if (!plural) return word;
      done = true;
      return plural;
    });
  }
  return `${amount(total)} ${rest}`.trim();
}
