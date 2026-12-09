import { Membership } from '../models/index.js';
import { karachiDay } from '../utils/time.js';

export function statusFor(m, today = karachiDay()) {
  if (m.status === 'frozen') return 'frozen';
  return m.endDate < today ? 'expired' : 'active';
}

// Called at midnight by the n8n nightly workflow and safe to run any time.
export async function refreshMembershipStatuses(today = karachiDay()) {
  const expired = await Membership.updateMany(
    { status: 'active', endDate: { $lt: today } },
    { $set: { status: 'expired' } },
  );
  const reactivated = await Membership.updateMany(
    { status: 'expired', endDate: { $gte: today } },
    { $set: { status: 'active' } },
  );
  return { expired: expired.modifiedCount, reactivated: reactivated.modifiedCount };
}

export async function currentMembership(userId, today = karachiDay()) {
  const m = await Membership.findOne({ userId, startDate: { $lte: today } })
    .sort({ startDate: -1 })
    .populate('planId', 'name durationDays pricePKR')
    .lean();
  if (!m) return null;
  return { ...m, status: statusFor(m, today) };
}
