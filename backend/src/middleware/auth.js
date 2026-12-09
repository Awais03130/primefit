import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { User } from '../models/index.js';
import { HttpError, asyncHandler } from '../utils/http.js';

export function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: '12h' });
}

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Sign in to continue');
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new HttpError(401, 'Your session has expired. Sign in again.');
  }
  if (payload.purpose) throw new HttpError(401, 'Invalid session token');
  const user = await User.findById(payload.sub).lean();
  if (!user) throw new HttpError(401, 'Account not found');
  req.user = user;
  next();
});

export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) return next(new HttpError(401, 'Sign in to continue'));
  if (!roles.includes(req.user.role)) return next(new HttpError(403, 'Your role cannot do this'));
  return next();
};

// Members read their own data, coaches read assigned members, owners read everyone.
export async function assertMemberAccess(reqUser, memberId) {
  const id = String(memberId);
  if (reqUser.role === 'owner') return;
  if (reqUser.role === 'member') {
    if (String(reqUser._id) !== id) throw new HttpError(403, 'You can only see your own data');
    return;
  }
  if (reqUser.role === 'coach') {
    const member = await User.findById(id).select('coachId').lean();
    if (!member || String(member.coachId) !== String(reqUser._id)) {
      throw new HttpError(403, 'This member is not assigned to you');
    }
  }
}

// Filter for queries that list member-owned records.
export async function memberScopeFilter(reqUser, field = 'userId') {
  if (reqUser.role === 'owner') return {};
  if (reqUser.role === 'member') return { [field]: reqUser._id };
  const ids = await User.find({ coachId: reqUser._id, role: 'member' }).distinct('_id');
  return { [field]: { $in: ids } };
}

export function requireApiKey(req, _res, next) {
  const given = req.headers['x-api-key'] || '';
  const expected = env.n8n.apiKey;
  if (!expected) return next(new HttpError(503, 'Automation key is not configured'));
  const a = Buffer.from(String(given));
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return next(new HttpError(401, 'Invalid automation key'));
  }
  return next();
}
