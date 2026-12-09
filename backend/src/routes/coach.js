import { Router } from 'express';
import { z } from 'zod';
import { OutreachMessage, RiskScore, User } from '../models/index.js';
import { requireAuth, requireRole, assertMemberAccess, memberScopeFilter } from '../middleware/auth.js';
import { validate, validId } from '../middleware/common.js';
import { asyncHandler, HttpError } from '../utils/http.js';
import { computeRiskForMember, recomputeAll } from '../services/risk.js';
import { env } from '../config/env.js';

const router = Router();
// Mounted at /api, so the role check is per route (a router-level check would block other routers).
router.use(requireAuth);
const staff = requireRole('coach', 'owner');

// ---------- Risk ----------
router.get(
  '/risk',
  staff,
  asyncHandler(async (req, res) => {
    const filter = await memberScopeFilter(req.user);
    if (req.query.level) filter.level = req.query.level;
    const items = await RiskScore.find(filter).sort({ score: -1 }).populate({ path: 'userId', select: 'name memberCode email coachId', populate: { path: 'coachId', select: 'name' } }).lean();
    res.json({ items: items.filter((r) => r.userId), method: 'Rule-based score from visits, meal logs and plan adherence. Not machine learning.' });
  }),
);

router.post(
  '/risk/recompute',
  staff,
  validate(z.object({ userId: z.string().optional() })),
  asyncHandler(async (req, res) => {
    if (req.body.userId) {
      await assertMemberAccess(req.user, req.body.userId);
      const member = await User.findById(req.body.userId).lean();
      return res.json({ risk: await computeRiskForMember(member) });
    }
    const filter = req.user.role === 'coach' ? { coachId: req.user._id } : {};
    return res.json({ recomputed: await recomputeAll(filter) });
  }),
);

// ---------- Outreach ----------
const REASON_LINES = [
  [/visits fell|no check-in/i, 'we have missed you at the gym lately'],
  [/meals logged/i, 'your meal log has been quiet this week'],
  [/on target/i, 'sticking to the plan has looked tough this week'],
];

export function draftOutreachText(memberName, coachName, mainReason) {
  const line = REASON_LINES.find(([rx]) => rx.test(mainReason || ''))?.[1] || 'we wanted to check in on your progress';
  const first = memberName.split(' ')[0];
  return `Hi ${first}, this is ${coachName} from MyPrimeFit. I noticed ${line}. Everything okay? Reply to this email or find me at the gym and we will adjust your plan together.`;
}

router.get(
  '/outreach',
  staff,
  asyncHandler(async (req, res) => {
    const filter = await memberScopeFilter(req.user, 'memberId');
    if (req.query.status) filter.status = req.query.status;
    const items = await OutreachMessage.find(filter).sort({ createdAt: -1 }).limit(100).populate('memberId', 'name email memberCode').populate('coachId', 'name').lean();
    res.json({ items });
  }),
);

async function loadOutreach(req) {
  const msg = await OutreachMessage.findById(req.params.id);
  if (!msg) throw new HttpError(404, 'Message not found');
  await assertMemberAccess(req.user, msg.memberId);
  return msg;
}

router.patch(
  '/outreach/:id',
  staff,
  validId(),
  validate(z.object({ text: z.string().trim().min(10, 'Message is too short').max(1000) })),
  asyncHandler(async (req, res) => {
    const msg = await loadOutreach(req);
    if (msg.status !== 'pending') throw new HttpError(409, 'Only pending messages can be edited');
    msg.text = req.body.text;
    await msg.save();
    res.json({ message: msg });
  }),
);

export async function triggerSend(msg) {
  const member = await User.findById(msg.memberId).lean();
  const coach = msg.coachId ? await User.findById(msg.coachId).lean() : null;
  // Demo accounts use the reserved .demo domain, which has no inboxes.
  if (/\.demo$/i.test(member?.email || '')) {
    msg.status = 'failed';
    msg.error = 'Demo account: there is no real inbox, so nothing was sent';
    await msg.save();
    return msg;
  }
  if (!env.n8n.sendWebhookUrl) {
    msg.status = 'failed';
    msg.error = 'N8N_SEND_WEBHOOK_URL is not configured';
    await msg.save();
    return msg;
  }
  try {
    const r = await fetch(env.n8n.sendWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': env.n8n.apiKey },
      body: JSON.stringify({ messageId: String(msg._id), to: member.email, memberName: member.name, coachName: coach?.name || 'your coach', coachEmail: coach?.email, text: msg.text }),
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) throw new Error(`n8n responded ${r.status}`);
    msg.status = 'sent';
    msg.sentAt = new Date();
    msg.error = undefined;
  } catch (e) {
    msg.status = 'failed';
    msg.error = e.message;
  }
  await msg.save();
  return msg;
}

router.post(
  '/outreach/:id/approve',
  staff,
  validId(),
  asyncHandler(async (req, res) => {
    const msg = await loadOutreach(req);
    if (!['pending', 'failed'].includes(msg.status)) throw new HttpError(409, 'This message was already handled');
    msg.status = 'approved';
    msg.approvedBy = req.user._id;
    await msg.save();
    const sent = await triggerSend(msg);
    res.json({ message: sent });
  }),
);

router.post(
  '/outreach/:id/reject',
  staff,
  validId(),
  validate(z.object({ reason: z.string().max(300).optional() })),
  asyncHandler(async (req, res) => {
    const msg = await loadOutreach(req);
    if (msg.status !== 'pending') throw new HttpError(409, 'Only pending messages can be rejected');
    msg.status = 'rejected';
    msg.rejectionReason = req.body.reason;
    await msg.save();
    res.json({ message: msg });
  }),
);

export default router;
