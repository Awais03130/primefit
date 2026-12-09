// All day boundaries use Asia/Karachi (UTC+05:00, no daylight saving).
// Dates are stored in UTC. A "Karachi day" is stored as the string YYYY-MM-DD.

export const TZ = 'Asia/Karachi';
const OFFSET_MS = 5 * 60 * 60 * 1000;

export function karachiDay(date = new Date()) {
  const d = new Date(new Date(date).getTime() + OFFSET_MS);
  return d.toISOString().slice(0, 10);
}

export function addDays(day, n) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(fromDay, toDay) {
  return Math.round((new Date(`${toDay}T00:00:00Z`) - new Date(`${fromDay}T00:00:00Z`)) / 86400000);
}

// UTC instant at which a Karachi day starts.
export function karachiDayStart(day) {
  return new Date(new Date(`${day}T00:00:00Z`).getTime() - OFFSET_MS);
}

export function lastNDays(n, endDay = karachiDay()) {
  const out = [];
  for (let i = n - 1; i >= 0; i -= 1) out.push(addDays(endDay, -i));
  return out;
}

export function karachiHour(date = new Date()) {
  return new Date(new Date(date).getTime() + OFFSET_MS).getUTCHours();
}

export function ageOn(dob, day = karachiDay()) {
  const birth = new Date(dob);
  const ref = new Date(`${day}T00:00:00Z`);
  let age = ref.getUTCFullYear() - birth.getUTCFullYear();
  const m = ref.getUTCMonth() - birth.getUTCMonth();
  if (m < 0 || (m === 0 && ref.getUTCDate() < birth.getUTCDate())) age -= 1;
  return age;
}

export function defaultMealType(date = new Date()) {
  const h = karachiHour(date);
  if (h >= 4 && h < 11) return 'breakfast';
  if (h >= 11 && h < 16) return 'lunch';
  if (h >= 16 && h < 19) return 'snack';
  return 'dinner';
}
