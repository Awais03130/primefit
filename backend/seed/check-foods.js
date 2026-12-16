// Checks every food in seed/foods.json with the same number check the app runs on save,
// applies the corrections in src/config/foodCorrections.js, and marks the foods that pass.
//   npm run check:foods            report only
//   npm run check:foods -- --write update foods.json
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkFoodNumbers } from '../src/services/foodCheck.js';
import { FOOD_CORRECTIONS } from '../src/config/foodCorrections.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.join(here, 'foods.json');
const foods = JSON.parse(readFileSync(file, 'utf8'));
const write = process.argv.includes('--write');

let corrected = 0;
for (const c of FOOD_CORRECTIONS) {
  const food = foods.find((f) => f.name === c.name);
  if (!food) {
    console.warn(`[check] correction for "${c.name}" has no matching food`);
    continue;
  }
  const changed = Object.entries(c.set).some(([k, v]) => food[k] !== v);
  if (changed) {
    Object.assign(food, c.set);
    corrected += 1;
  }
}

const failed = [];
for (const food of foods) {
  const problems = checkFoodNumbers(food);
  food.verified = problems.length === 0;
  if (problems.length) failed.push({ name: food.name, problems });
}

console.log(`[check] ${foods.length} foods, ${corrected} corrected, ${foods.length - failed.length} pass, ${failed.length} need a fix`);
for (const f of failed) console.log(`  - ${f.name}: ${f.problems.join(' ')}`);

if (write) {
  writeFileSync(file, `${JSON.stringify(foods, null, 1)}\n`);
  console.log('[check] foods.json updated');
}
process.exit(failed.length ? 1 : 0);
