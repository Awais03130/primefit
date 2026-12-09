import rateLimit from 'express-rate-limit';
import { ZodError } from 'zod';
import mongoose from 'mongoose';
import { RATE_LIMITS } from '../config/rules.js';
import { HttpError } from '../utils/http.js';

const json429 = (message) => (_req, res) => res.status(429).json({ error: message });

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: RATE_LIMITS.authPer15Min,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: json429('Too many attempts. Wait 15 minutes and try again.'),
});

export const codeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: RATE_LIMITS.codeChecksPer15Min,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: json429('Too many code attempts. Wait 15 minutes and try again.'),
});

const perUser = (req) => String(req.user?._id || req.ip);

export const parseLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: RATE_LIMITS.parsesPerHour,
  keyGenerator: perUser,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: json429('You reached 30 AI meal reads this hour. Add foods with search instead.'),
});

export const chatLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: RATE_LIMITS.chatPerHour,
  keyGenerator: perUser,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: json429('You reached 40 chat messages this hour. Try again later.'),
});

// Validate req.body (default) or req.query with a zod schema.
export const validate = (schema, where = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[where]);
  if (!result.success) {
    const fields = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    return next(new HttpError(400, fields[0] ? `${fields[0].path || 'input'}: ${fields[0].message}` : 'Invalid input', fields));
  }
  if (where === 'body') req.body = result.data;
  else req.validQuery = result.data;
  return next();
};

export const validId = (param = 'id') => (req, _res, next) => {
  if (!mongoose.isValidObjectId(req.params[param])) return next(new HttpError(400, 'Invalid id'));
  return next();
};

export function notFoundHandler(_req, res) {
  res.status(404).json({ error: 'Route not found' });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({ error: 'Invalid input', details: err.issues });
  }
  if (err?.name === 'MulterError') {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'File is larger than 10 MB' : err.message;
    return res.status(400).json({ error: msg });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ error: 'This record already exists' });
  }
  if (err?.name === 'ValidationError') {
    return res.status(400).json({ error: Object.values(err.errors)[0]?.message || 'Invalid input' });
  }
  if (err?.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid id' });
  }
  const status = err.status || 500;
  if (status >= 500) console.error('[error]', err.message);
  return res.status(status).json({
    error: status >= 500 && !err.expose ? 'Something went wrong on the server. Try again.' : err.message,
    ...(err.details ? { details: err.details } : {}),
  });
}
