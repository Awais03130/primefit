// Checks an automatic WhatsApp answer before it is sent (anything doubtful goes to a coach instead),
// and picks the message that tells a member a coach will reply.
import { HANDOFF_REPLY, OPEN_HOURS } from '../config/gymInfo.js';
import { TZ } from '../utils/time.js';

// Nutrition numbers come only from the food database, so an automatic answer never talks about them.
const NUTRITION_WORDS = /\b(k?cals?|calories?|protein|carbs?|carbohydrates?|fats?|macros?|sugar|grams?)\b/i;

// Every number in the text, without thousands commas or a trailing full stop or colon ("3,000." -> "3000").
export function numbersIn(text) {
  return (String(text).match(/\d[\d,.:]*/g) || []).map((n) => n.replace(/,/g, '').replace(/[.:]+$/, '')).filter(Boolean);
}

// ok: false when the answer is empty or too long, mentions nutrition, or has a number (a price, a time,
// a phone number) that is not in the gym info, so a made-up fact never reaches a member.
export function checkSupportAnswer(answer, facts) {
  const text = String(answer || '').trim();
  if (!text) return { ok: false, why: 'empty answer' };
  if (text.length > 600) return { ok: false, why: 'answer too long' };
  if (NUTRITION_WORDS.test(text)) return { ok: false, why: 'mentions nutrition' };
  const known = new Set();
  for (const k of numbersIn(JSON.stringify(facts))) {
    known.add(k);
    // A time such as 6:00 may be written 6, 6:00 or 6.00.
    if (k.includes(':')) known.add(k.split(':')[0]).add(k.replace(':', '.'));
  }
  const unknown = numbersIn(text).find((n) => !known.has(n));
  if (unknown) return { ok: false, why: `number ${unknown} is not in the gym info` };
  return { ok: true };
}

// The "a coach will reply" message: "shortly" while the gym is open, "when the gym opens" otherwise.
export function handoffReply(now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: 'numeric', hourCycle: 'h23' }).formatToParts(now).map((p) => [p.type, p.value]),
  );
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
  const hour = Number(parts.hour);
  const open = OPEN_HOURS.days.includes(day) && hour >= OPEN_HOURS.fromHour && hour < OPEN_HOURS.toHour;
  return open ? HANDOFF_REPLY.open : HANDOFF_REPLY.closed;
}
