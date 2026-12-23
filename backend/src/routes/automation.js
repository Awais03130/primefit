// Endpoints called only by n8n. Every route requires the x-api-key header.
import { Router } from 'express';
import { z } from 'zod';
import { requireApiKey } from '../middleware/auth.js';
import { validate } from '../middleware/common.js';
import { asyncHandler } from '../utils/http.js';
import { Attendance, DietPlan, EmailLog, MealLog, Membership, MembershipPlan, OutreachMessage, RiskScore, User, WeightEntry, WorkoutLog } from '../models/index.js';
import { addDays, karachiDay, lastNDays } from '../utils/time.js';
import { refreshMembershipStatuses } from '../services/membership.js';
import { recomputeAll } from '../services/risk.js';
import { draftOutreachText } from './coach.js';
import { env } from '../config/env.js';
import { sendEmail } from '../services/mailer.js';
import { answerSupportQuestion } from '../services/gemini.js';
import { GYM_INFO } from '../config/gymInfo.js';
import { handoffReply } from '../services/supportGuard.js';

const router = Router();
router.use(requireApiKey);

const appUrl = () => env.frontendUrl.split(',')[0];

// n8n calls this at 00:05 Asia/Karachi every night.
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

// n8n calls this for each WhatsApp message that reaches Chatwoot (workflow 07). Common questions
// (timings, fees, location, joining) get an answer from the gym info and the active membership
// plans. Everything else answers { handoff: true, reply } and a coach replies in Chatwoot; reply is
// the "a coach will reply" message. Photos and files always go to a coach.
router.post(
  '/support-answer',
  validate(z.object({ question: z.string().trim().max(1000).default(''), hasMedia: z.boolean().default(false) })),
  asyncHandler(async (req, res) => {
    const { question, hasMedia } = req.body;
    if (!question || hasMedia) return res.json({ handoff: true, reason: hasMedia ? 'A photo or file: a coach looks at it.' : 'Empty message.', reply: handoffReply() });
    const plans = await MembershipPlan.find({ active: true }).sort({ durationDays: 1 }).select('name durationDays pricePKR').lean();
    const facts = { ...GYM_INFO, membershipPlans: plans.map((p) => ({ name: p.name, days: p.durationDays, pricePKR: p.pricePKR })) };
    const result = await answerSupportQuestion(question, facts);
    return res.json(result.handoff ? { ...result, reply: handoffReply() } : result);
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

// Approved check-in messages waiting to be emailed. Each call claims what it returns, so two
// n8n runs never send the same message. A claim older than 10 minutes is offered again.
router.get(
  '/outreach-queue',
  asyncHandler(async (_req, res) => {
    const stale = new Date(Date.now() - 10 * 60000);
    const waiting = await OutreachMessage.find({ $or: [{ status: 'approved' }, { status: 'sending', claimedAt: { $lt: stale } }] })
      .sort({ updatedAt: 1 })
      .limit(20)
      .populate('memberId', 'name email')
      .populate('coachId', 'name email')
      .lean();
    const items = [];
    for (const m of waiting) {
      const claimed = await OutreachMessage.findOneAndUpdate(
        { _id: m._id, status: m.status, updatedAt: m.updatedAt },
        { $set: { status: 'sending', claimedAt: new Date() } },
      );
      if (!claimed || !m.memberId) continue;
      items.push({ messageId: m._id, to: m.memberId.email, memberName: m.memberId.name, coachName: m.coachId?.name || 'your coach', coachEmail: m.coachId?.email, text: m.text });
    }
    res.json({ items });
  }),
);

router.post(
  '/outreach/:id/result',
  validate(z.object({ status: z.enum(['sent', 'failed']), error: z.string().max(300).optional() })),
  asyncHandler(async (req, res) => {
    if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
    const msg = await OutreachMessage.findById(req.params.id).populate('memberId', 'email');
    if (!msg) return res.status(404).json({ error: 'Message not found' });
    const sent = req.body.status === 'sent';
    msg.status = sent ? 'sent' : 'failed';
    msg.sentAt = sent ? new Date() : undefined;
    msg.error = sent ? undefined : req.body.error || 'The email could not be sent';
    msg.claimedAt = undefined;
    await msg.save();
    res.json({ ok: true, status: msg.status });
  }),
);

// n8n composes an email and the API sends it with the gym's Gmail login it already has, so
// n8n needs no email password of its own. Demo addresses are skipped; a send that fails
// answers 502 so the workflow takes its failure branch. Every email is logged.
router.post(
  '/send-email',
  validate(
    z.object({
      to: z.string().trim().email(),
      toName: z.string().max(120).optional(),
      subject: z.string().trim().min(1).max(200),
      html: z.string().min(1).max(300000),
      replyTo: z.union([z.string().trim().email(), z.literal('')]).optional(),
      type: z.string().max(40),
    }),
  ),
  asyncHandler(async (req, res) => {
    const r = await sendEmail({ ...req.body, replyTo: req.body.replyTo || undefined, via: 'n8n' });
    if (r.status === 'failed') return res.status(502).json(r);
    if (r.reason === 'not-configured') return res.status(503).json(r);
    res.json(r);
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
