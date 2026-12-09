import { RISK } from '../config/rules.js';
import { Attendance, DietPlan, MealLog, Membership, RiskScore, User } from '../models/index.js';
import { addDays, daysBetween, karachiDay, lastNDays } from '../utils/time.js';

export function levelFor(score) {
  if (score >= RISK.levels.high) return 'high';
  if (score >= RISK.levels.medium) return 'medium';
  return 'low';
}

/**
 * Pure scoring function so it can be unit tested.
 * input: { today, historyStart, attendanceDays:Set, mealDays:Set, dayCalories:Map, targetCalories|null, membershipActive }
 */
export function scoreSignals(input) {
  const { today, historyStart, attendanceDays, mealDays, dayCalories, targetCalories, membershipActive } = input;
  if (daysBetween(historyStart, today) < RISK.minHistoryDays) {
    return { score: 0, level: 'not_scored', reasons: ['New member with under 14 days of history. Not scored yet.'] };
  }
  let score = 0;
  const reasons = [];
  const last14 = lastNDays(14, today);
  const prev14 = lastNDays(14, addDays(today, -14));
  const visitsLast = last14.filter((d) => attendanceDays.has(d)).length;
  const visitsPrev = prev14.filter((d) => attendanceDays.has(d)).length;
  if (visitsPrev > 0) {
    const drop = (visitsPrev - visitsLast) / visitsPrev;
    if (drop > RISK.visitDropHigh.threshold) {
      score += RISK.visitDropHigh.points;
      reasons.push(`Visits fell ${Math.round(drop * 100)}% (${visitsPrev} to ${visitsLast} in 14 days).`);
    } else if (drop >= RISK.visitDropMedium.min) {
      score += RISK.visitDropMedium.points;
      reasons.push(`Visits fell ${Math.round(drop * 100)}% (${visitsPrev} to ${visitsLast} in 14 days).`);
    }
  }
  if (membershipActive) {
    const sorted = [...attendanceDays].filter((d) => d <= today).sort();
    const lastVisit = sorted[sorted.length - 1];
    const gap = lastVisit ? daysBetween(lastVisit, today) : daysBetween(historyStart, today);
    if (gap >= RISK.noVisitDays.days) {
      score += RISK.noVisitDays.points;
      reasons.push(lastVisit ? `No check-in for ${gap} days.` : 'No check-in since joining.');
    }
  }
  const last7 = lastNDays(7, today);
  const loggedDays = last7.filter((d) => mealDays.has(d)).length;
  if (loggedDays <= RISK.mealLogsLow.maxDays) {
    score += RISK.mealLogsLow.points;
    reasons.push(`Meals logged on only ${loggedDays} of the last 7 days.`);
  } else if (loggedDays <= RISK.mealLogsMedium.maxDays) {
    score += RISK.mealLogsMedium.points;
    reasons.push(`Meals logged on ${loggedDays} of the last 7 days.`);
  }
  if (targetCalories) {
    const within = last7.filter((d) => {
      const c = dayCalories.get(d);
      return c && Math.abs(c - targetCalories) <= targetCalories * RISK.adherenceWindow;
    }).length;
    const share = within / 7;
    if (share < RISK.adherenceLow.maxShare) {
      score += RISK.adherenceLow.points;
      reasons.push(`On target on only ${within} of the last 7 days.`);
    } else if (share < RISK.adherenceMedium.maxShare) {
      score += RISK.adherenceMedium.points;
      reasons.push(`On target on ${within} of the last 7 days.`);
    }
  }
  score = Math.min(100, score);
  return { score, level: levelFor(score), reasons: reasons.length ? reasons : ['Consistent visits and logging.'] };
}

export async function computeRiskForMember(member, today = karachiDay()) {
  const from = addDays(today, -27);
  const [att, meals, plan, membership] = await Promise.all([
    Attendance.find({ userId: member._id, date: { $gte: from, $lte: today } }).select('date').lean(),
    MealLog.find({ userId: member._id, date: { $gte: addDays(today, -6), $lte: today } }).select('date totals').lean(),
    DietPlan.findOne({ userId: member._id, status: 'approved' }).sort({ approvedAt: -1 }).select('targets').lean(),
    Membership.findOne({ userId: member._id, startDate: { $lte: today } }).sort({ startDate: -1 }).lean(),
  ]);
  const dayCalories = new Map();
  for (const m of meals) dayCalories.set(m.date, (dayCalories.get(m.date) || 0) + (m.totals?.calories || 0));
  const result = scoreSignals({
    today,
    historyStart: karachiDay(member.createdAt),
    attendanceDays: new Set(att.map((a) => a.date)),
    mealDays: new Set(meals.map((m) => m.date)),
    dayCalories,
    targetCalories: plan?.targets?.calories || null,
    membershipActive: membership?.status === 'active' && membership.endDate >= today,
  });
  const doc = await RiskScore.findOneAndUpdate(
    { userId: member._id },
    { ...result, computedAt: new Date(), isDemo: !!member.isDemo },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  ).lean();
  return doc;
}

export async function recomputeAll(filter = {}) {
  const members = await User.find({ role: 'member', ...filter }).select('_id createdAt isDemo').lean();
  let count = 0;
  for (const m of members) {
    await computeRiskForMember(m);
    count += 1;
  }
  return count;
}
