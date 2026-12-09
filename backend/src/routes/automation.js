// Endpoints called only by n8n. Every route requires the x-api-key header.
import { Router } from 'express';
import { z } from 'zod';
import { requireApiKey } from '../middleware/auth.js';
import { validate } from '../middleware/common.js';
import { asyncHandler } from '../utils/http.js';
import { Attendance, DietPlan, EmailLog, MealLog, Membership, OutreachMessage, RiskScore, User, WeightEntry, WorkoutLog } from '../models/index.js';
import { addDays, karachiDay, lastNDays } from '../utils/time.js';
import { refreshMembershipStatuses } from '../services/membership.js';
import { recomputeAll } from '../services/risk.js';
import { draftOutreachText } from './coach.js';
import { env } from '../config/env.js';

const router = Router();
router.use(requireApiKey);

const appUrl = () => env.frontendUrl.split(',')[0];

// Fix from the review: Render free services sleep, so in-process cron is unreliable.
// n8n (always on, on the VM) calls this at 00:05 Asia/Karachi every night.
router.post(
  '/nightly',
  asyncHandler(async (_req, res) => {
    const memberships = await refreshMembershipStatuses();
    const scored = await recomputeAll();
    res.json({ ok: true, date: karachiDay(), memberships, riskScored: scored });
  }),
);

router.get(
  '/active-members',
  asyncHandler(async (_req, res) => {
    const today = karachiDay();
    const ids = await Membership.distinct('userId', { status: 'active', startDate: { $lte: today }, endDate: { $gte: today } });
    const members = await User.find({ _id: { $in: ids }, role: 'member' }).populate('coachId', 'name').lean();
    const week = lastNDays(7, today);
    const att = await Attendance.find({ userId: { $in: ids }, date: { $in: week } }).select('userId').lean();
    const visits = new Map();
    for (const a of att) visits.set(String(a.userId), (visits.get(String(a.userId)) || 0) + 1);
    res.json({
      appUrl: appUrl(),
      items: members.map((m) => ({ id: m._id, name: m.name, firstName: m.name.split(' ')[0], email: m.email, coachName: m.coachId?.name || 'your coach', visitsThisWeek: visits.get(String(m._id)) || 0 })),
    });
  }),
);

router.get(
  '/at-risk',
  asyncHandler(async (_req, res) => {
    const risks = await RiskScore.find({ level: 'high' }).sort({ score: -1 }).populate({ path: 'userId', select: 'name email coachId', populate: { path: 'coachId', select: 'name email' } }).lean();
    res.json({ items: risks.filter((r) => r.userId).map((r) => ({ memberId: r.userId._id, name: r.userId.name, email: r.userId.email, coachName: r.userId.coachId?.name, coachEmail: r.userId.coachId?.email, score: r.score, reasons: r.reasons })) });
  }),
);

// Creates draft check-in messages for high-risk members. Skips members who already have a
// pending draft or received a message in the last 7 days. Returns drafts grouped by coach.
router.post(
  '/outreach-drafts',
  validate(z.object({ memberIds: z.array(z.string()).optional() }).default({})),
  asyncHandler(async (req, res) => {
    const filter = { level: 'high' };
    if (req.body.memberIds?.length) filter.userId = { $in: req.body.memberIds };
    const risks = await RiskScore.find(filter).populate({ path: 'userId', select: 'name email coachId isDemo', populate: { path: 'coachId', select: 'name email' } }).lean();
    const since = new Date(Date.now() - 7 * 86400000);
    const created = [];
    for (const r of risks) {
      const m = r.userId;
      if (!m) continue;
      const recent = await OutreachMessage.exists({ memberId: m._id, $or: [{ status: 'pending' }, { createdAt: { $gte: since } }] });
      if (recent) continue;
      const coachName = m.coachId?.name || 'your coach';
      const msg = await OutreachMessage.create({ memberId: m._id, coachId: m.coachId?._id, reason: r.reasons[0], text: draftOutreachText(m.name, coachName, r.reasons[0]), isDemo: !!m.isDemo });
      created.push({ id: msg._id, memberName: m.name, coachName, coachEmail: m.coachId?.email, reason: r.reasons[0] });
    }
    const byCoach = {};
    for (const c of created) {
      const key = c.coachEmail || 'unassigned';
      byCoach[key] = byCoach[key] || { coachName: c.coachName, coachEmail: c.coachEmail, drafts: [] };
      byCoach[key].drafts.push(c);
    }
    res.status(201).json({ created: created.length, coaches: Object.values(byCoach).filter((c) => c.coachEmail), queueUrl: `${appUrl()}/coach/outreach` });
  }),
);

router.get(
  '/expiring-memberships',
  asyncHandler(async (req, res) => {
    const days = Math.min(30, Math.max(0, Number(req.query.days ?? 3)));
    const target = addDays(karachiDay(), days);
    const items = await Membership.find({ status: 'active', endDate: target }).populate('userId', 'name email').populate('planId', 'name pricePKR').lean();
    res.json({ endDate: target, items: items.filter((m) => m.userId).map((m) => ({ name: m.userId.name, firstName: m.userId.name.split(' ')[0], email: m.userId.email, plan: m.planId?.name, pricePKR: m.planId?.pricePKR, endDate: m.endDate })) });
  }),
);

router.get(
  '/weekly-reports',
  asyncHandler(async (_req, res) => {
    const today = karachiDay();
    const from = addDays(today, -6);
    const members = await User.find({ role: 'member' }).select('name email').lean();
    const ids = members.map((m) => m._id);
    const [att, meals, workouts, weights, plans] = await Promise.all([
      Attendance.find({ userId: { $in: ids }, date: { $gte: from, $lte: today } }).select('userId').lean(),
      MealLog.find({ userId: { $in: ids }, date: { $gte: from, $lte: today } }).select('userId date totals').lean(),
      WorkoutLog.find({ userId: { $in: ids }, date: { $gte: from, $lte: today } }).select('userId').lean(),
      WeightEntry.find({ userId: { $in: ids }, date: { $gte: addDays(today, -13), $lte: today } }).sort({ date: 1 }).lean(),
      DietPlan.find({ userId: { $in: ids }, status: 'approved' }).select('userId targets').lean(),
    ]);
    const count = (arr) => arr.reduce((m, x) => m.set(String(x.userId), (m.get(String(x.userId)) || 0) + 1), new Map());
    const visits = count(att);
    const sessions = count(workouts);
    const targetBy = new Map(plans.map((p) => [String(p.userId), p.targets?.calories]));
    const items = members.map((m) => {
      const k = String(m._id);
      const mine = meals.filter((x) => String(x.userId) === k);
      const byDay = new Map();
      for (const x of mine) byDay.set(x.date, (byDay.get(x.date) || 0) + (x.totals?.calories || 0));
      const avg = byDay.size ? Math.round([...byDay.values()].reduce((a, b) => a + b, 0) / byDay.size) : null;
      const ws = weights.filter((w) => String(w.userId) === k);
      const change = ws.length > 1 ? Math.round((ws[ws.length - 1].weightKg - ws[0].weightKg) * 10) / 10 : null;
      return { name: m.name, firstName: m.name.split(' ')[0], email: m.email, visits: visits.get(k) || 0, workouts: sessions.get(k) || 0, mealDays: byDay.size, avgCalories: avg, targetCalories: targetBy.get(k) || null, weightChange14d: change };
    });
    res.json({ from, to: today, appUrl: appUrl(), items });
  }),
);

router.post(
  '/email-log',
  validate(z.object({ to: z.string(), type: z.string().max(40), status: z.enum(['sent', 'failed']), error: z.string().max(300).optional() })),
  asyncHandler(async (req, res) => {
    await EmailLog.create({ ...req.body, via: 'n8n' });
    res.status(201).json({ ok: true });
  }),
);

export default router;
