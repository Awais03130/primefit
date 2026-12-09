export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/** A server-side error whose message is safe and useful to show, such as email being down. */
export function serviceError(status, message) {
  const e = new HttpError(status, message);
  e.expose = true;
  return e;
}

export const badRequest = (msg, details) => new HttpError(400, msg, details);
export const notFound = (msg = 'Not found') => new HttpError(404, msg);
export const forbidden = (msg = 'You do not have access to this resource') => new HttpError(403, msg);

export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function pageParams(query, defaults = { limit: 20, maxLimit: 100 }) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(defaults.maxLimit, Math.max(1, parseInt(query.limit, 10) || defaults.limit));
  return { page, limit, skip: (page - 1) * limit };
}

export async function paginate(model, filter, query, { sort = { createdAt: -1 }, populate, select } = {}) {
  const { page, limit, skip } = pageParams(query);
  let q = model.find(filter).sort(sort).skip(skip).limit(limit);
  if (populate) q = q.populate(populate);
  if (select) q = q.select(select);
  const [items, total] = await Promise.all([q.lean(), model.countDocuments(filter)]);
  return { items, page, limit, total, pages: Math.ceil(total / limit) || 1 };
}

export const round1 = (n) => Math.round(n * 10) / 10;
export const round0 = (n) => Math.round(n);

export function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
