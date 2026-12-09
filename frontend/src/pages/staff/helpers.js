export * from '../../lib/format.js';

const TZ_OFFSET_MS = 5 * 60 * 60 * 1000;

// Last n Karachi days, oldest first, as YYYY-MM-DD.
export function lastDays(n) {
  const today = new Date(Date.now() + TZ_OFFSET_MS);
  const out = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - i);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}
