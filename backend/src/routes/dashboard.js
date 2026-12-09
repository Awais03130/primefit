import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http.js';
import {
  Attendance, DietPlan, WorkoutPlan, WorkoutLog, NextTarget, OutreachMessage, Profile, RiskScore, User, WeightEntry, Membership,
} from '../models/index.js';
import { addDays, karachiDay, lastNDays } from '../utils/time.js';
import { dailySummary } from './meals.js';
import { streakFrom } from './attendance.js';
import { currentMembership } from '../services/membership.js';
import { DISCLAIMER } from '../config/rules.js';

const router = Router();
router.use(requireAuth);

export function planDayIndex(day = karachiDay()) {
  return ((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7) + 1; // Monday = 1
}

router.get(
  '/member',
  requireRole('member'),
  asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const today = karachiDay();
    const [summary, att, weights, diet, dietPending, workout, workoutPending, targets, membership, profile] = await Promise.all([
      dailySummary(userId, today),
      Attendance.find({ userId }).select('date').lean(),
      WeightEntry.find({ userId }).sort({ date: 1 }).lean(),
      DietPlan.findOne({ userId, status: 'approved' }).sort({ approvedAt: -1 }).lean(),
      DietPlan.findOne({ userId, status: { $in: ['draft', 'rejected'] } }).sort({ createdAt: -1 }).select('status rejectionReason createdAt').lean(),
      WorkoutPlan.findOne({ userId, status: 'approved' }).sort({ approvedAt: -1 }).lean(),
      WorkoutPlan.findOne({ userId, status: { $in: ['draft', 'rejected'] } }).sort({ createdAt: -1 }).select('status rejectionReason createdAt').lean(),
      NextTarget.find({ userId }).populate('exerciseId', 'name type').lean(),
      currentMembership(userId, today),
      Profile.findOne({ userId }).lean(),
    ]);
    const lastLog = await WorkoutLog.findOne({ userId }).sort({ date: -1, createdAt: -1 }).select('date dayName').lean();
    const dates = att.map((a) => a.date);
    // Week runs Monday to Sunday in Asia/Karachi.
    const weekStart = addDays(today, -(planDayIndex(today) - 1));
    const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
    const sessionsThisWeek = await WorkoutLog.countDocuments({ userId, date: { $gte: weekStart, $lte: today } });
    // Next session in the approved plan's rotation: the day after the last one logged.
    let workoutToday = null;
    if (workout?.days?.length) {
      const lastIdx = lastLog ? workout.days.findIndex((d) => d.name === lastLog.dayName) : -1;
      const doneToday = lastLog?.date === today;
      const idx = doneToday ? Math.max(lastIdx, 0) : (lastIdx + 1) % workout.days.length;
      const day = workout.days[idx];
      const sets = day.exercises.reduce((s, e) => s + (e.sets || 0), 0);
      workoutToday = {
        name: day.name,
        exercises: day.exercises.length,
        sets,
        minutes: Math.round((sets * 2.5) / 5) * 5,
        doneToday,
        muscles: [...new Set(day.exercises.map((e) => e.name))].slice(0, 3),
      };
    }
    const latestWeight = weights.length ? weights[weights.length - 1].weightKg : profile?.weightKg;
    const bmi = profile?.heightCm && latestWeight ? Math.round((latestWeight / (profile.heightCm / 100) ** 2) * 10) / 10 : null;
    const todayPlan = diet ? diet.days.find((d) => d.day === planDayIndex(today)) || diet.days[0] : null;
    res.json({
      today,
      summary: { totals: summary.totals, targets: summary.targets, remaining: summary.remaining, byMeal: summary.byMeal },
      streak: streakFrom(dates, today),
      checkedInToday: dates.includes(today),
      last30: lastNDays(30, today).map((d) => ({ date: d, present: dates.includes(d) })),
      weights,
      todayPlan,
      planStatus: {
        diet: diet ? 'approved' : dietPending?.status === 'draft' ? 'waiting' : dietPending?.status === 'rejected' ? 'rejected' : 'none',
        dietRejection: !diet && dietPending?.status === 'rejected' ? dietPending.rejectionReason : null,
        workout: workout ? 'approved' : workoutPending?.status === 'draft' ? 'waiting' : workoutPending?.status === 'rejected' ? 'rejected' : 'none',
      },
      nextTargets: targets.slice(0, 6),
      membership,
      profileComplete: !!(profile?.dob && profile?.goal && profile?.weightKg && profile?.heightCm && profile?.activity && profile?.sex && profile?.weeklyBudgetPKR && profile?.mealsPerDay),
      goal: profile?.goal,
      week: weekDays.map((d) => ({ date: d, present: dates.includes(d), future: d > today })),
      checkinsThisWeek: weekDays.filter((d) => dates.includes(d)).length,
      sessionsThisWeek,
      trainingDaysPerWeek: workout?.daysPerWeek || profile?.trainingDaysPerWeek || 3,
      workoutToday,
      body: { weightKg: latestWeight ?? null, heightCm: profile?.heightCm ?? null, bmi },
      totalCheckins: dates.length,
      isDemo: !!req.user.isDemo,
      disclaimer: DISCLAIMER,
    });
  }),
);

router.get(
  '/coach',
  requireRole('coach', 'owner'),
  asyncHandler(async (req, res) => {
    const memberFilter = req.user.role === 'coach' ? { role: 'member', coachId: req.user._id } : { role: 'member' };
    const members = await User.find(memberFilter).select('_id name memberCode isDemo').lean();
    const ids = members.map((m) => m._id);
    const today = karachiDay();
    const [risks, dietDrafts, workoutDrafts, outreachPending, todayAtt] = await Promise.all([
      RiskScore.find({ userId: { $in: ids } }).sort({ score: -1 }).lean(),
      DietPlan.find({ userId: { $in: ids }, status: 'draft' }).sort({ createdAt: 1 }).populate('userId', 'name memberCode').select('userId targets weeklyCostPKR createdAt warnings').lean(),
      WorkoutPlan.find({ userId: { $in: ids }, status: 'draft' }).sort({ createdAt: 1 }).populate('userId', 'name memberCode').select('userId template createdAt').lean(),
      OutreachMessage.find({ memberId: { $in: ids }, status: 'pending' }).sort({ createdAt: 1 }).populate('memberId', 'name memberCode').lean(),
      Attendance.countDocuments({ userId: { $in: ids }, date: today }),
    ]);
    const byId = new Map(members.map((m) => [String(m._id), m]));
    const atRisk = risks.filter((r) => r.level === 'high' || r.level === 'medium').slice(0, 8).map((r) => ({ ...r, member: byId.get(String(r.userId)) }));
    res.json({
      counts: {
        members: members.length,
        highRisk: risks.filter((r) => r.level === 'high').length,
        mediumRisk: risks.filter((r) => r.level === 'medium').length,
        pendingDiet: dietDrafts.length,
        pendingWorkout: workoutDrafts.length,
        pendingOutreach: outreachPending.length,
        checkedInToday: todayAtt,
      },
      atRisk,
      dietDrafts,
      workoutDrafts,
      outreachPending,
      isDemo: members.some((m) => m.isDemo),
    });
  }),
);

export async function retention30(today = karachiDay()) {
  const last = { $gte: addDays(today, -29), $lte: today };
  const prev = { $gte: addDays(today, -59), $lte: addDays(today, -30) };
  const [lastIds, prevIds] = await Promise.all([Attendance.distinct('userId', { date: last }), Attendance.distinct('userId', { date: prev })]);
  const lastSet = new Set(lastIds.map(String));
  const retained = prevIds.filter((id) => lastSet.has(String(id))).length;
  return { retained, base: prevIds.length, rate: prevIds.length ? Math.round((retained / prevIds.length) * 1000) / 10 : null };
}

router.get(
  '/owner',
  requireRole('owner'),
  asyncHandler(async (req, res) => {
    const today = karachiDay();
    const days30 = lastNDays(30, today);
    const [activeMembers, expiring, todayCheckins, risks, retention, attAgg, members, weights, profiles] = await Promise.all([
      Membership.distinct('userId', { status: 'active', startDate: { $lte: today }, endDate: { $gte: today } }),
      Membership.find({ status: 'active', endDate: { $gte: today, $lte: addDays(today, 7) } }).populate('userId', 'name memberCode').populate('planId', 'name').sort({ endDate: 1 }).lean(),
      Attendance.countDocuments({ date: today }),
      RiskScore.find({}).lean(),
      retention30(today),
      Attendance.aggregate([{ $match: { date: { $gte: days30[0], $lte: today } } }, { $group: { _id: '$date', n: { $sum: 1 } } }]),
      User.find({ role: 'member' }).select('name memberCode coachId isDemo').populate('coachId', 'name').lean(),
      WeightEntry.find({}).sort({ date: 1 }).select('userId weightKg date').lean(),
      Profile.find({}).select('userId goal').lean(),
    ]);
    const attByDay = new Map(attAgg.map((a) => [a._id, a.n]));
    const levelCount = { high: 0, medium: 0, low: 0, not_scored: 0 };
    for (const r of risks) levelCount[r.level] = (levelCount[r.level] || 0) + 1;
    const wBy = new Map();
    for (const w of weights) {
      const k = String(w.userId);
      if (!wBy.has(k)) wBy.set(k, []);
      wBy.get(k).push(w);
    }
    const goalBy = new Map(profiles.map((p) => [String(p.userId), p.goal]));
    const riskBy = new Map(risks.map((r) => [String(r.userId), r]));
    const progress = members.map((m) => {
      const ws = wBy.get(String(m._id)) || [];
      const first = ws[0]?.weightKg;
      const current = ws[ws.length - 1]?.weightKg;
      const change = first !== undefined && current !== undefined ? Math.round((current - first) * 10) / 10 : null;
      const goal = goalBy.get(String(m._id));
      let onTrack = null;
      if (change !== null && ws.length > 1) {
        if (goal === 'lose') onTrack = change < 0;
        else if (goal === 'gain') onTrack = change > 0;
        else if (goal === 'maintain') onTrack = Math.abs(change) <= 1;
      }
      return { _id: m._id, name: m.name, memberCode: m.memberCode, coach: m.coachId?.name, goal, startWeight: first ?? null, currentWeight: current ?? null, change, onTrack, risk: riskBy.get(String(m._id))?.level || null };
    });
    res.json({
      cards: {
        activeMembers: activeMembers.length,
        expiringIn7: expiring.length,
        todayCheckins,
        atRisk: levelCount.high,
        retention30: retention.rate,
        retentionDetail: retention,
      },
      dailyCheckins: days30.map((d) => ({ date: d, count: attByDay.get(d) || 0 })),
      riskLevels: levelCount,
      expiring,
      progress,
      isDemo: members.some((m) => m.isDemo),
    });
  }),
);

export default router;
