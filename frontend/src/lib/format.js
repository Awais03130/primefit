const TZ = 'Asia/Karachi';

export const kcal = (n) => (n === null || n === undefined ? '–' : Math.round(n).toLocaleString('en-PK'));
export const grams = (n) => (n === null || n === undefined ? '–' : `${Math.round(n)} g`);
export const pkr = (n) => (n === null || n === undefined ? '–' : `PKR ${Math.round(n).toLocaleString('en-PK')}`);
export const kg = (n) => (n === null || n === undefined ? '–' : `${Number(n).toFixed(1)} kg`);

export function todayKarachi() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

// "2026-12-05" -> "Sat 5 Dec"
export function dayLabel(day, opts = { weekday: 'short', day: 'numeric', month: 'short' }) {
  if (!day) return '–';
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' });
}

export function dateTime(iso) {
  if (!iso) return '–';
  return new Date(iso).toLocaleString('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function timeAgo(iso) {
  if (!iso) return '';
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}

export const MEAL_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };
export const GOAL_LABEL = { lose: 'Lose weight', maintain: 'Maintain', gain: 'Gain weight' };
export const ACTIVITY_LABEL = { sedentary: 'Sedentary', light: 'Light', moderate: 'Moderate', active: 'Active' };

export function servingsText(s) {
  const n = Number(s);
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

export function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}
