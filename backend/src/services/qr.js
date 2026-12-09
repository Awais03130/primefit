import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { HttpError } from '../utils/http.js';

// The QR code holds a signed, short-lived token, never the raw member id.
export function signCheckinToken(userId) {
  return jwt.sign({ sub: String(userId), purpose: 'checkin' }, env.jwtSecret, { expiresIn: '7d' });
}

export function verifyCheckinToken(token) {
  try {
    const payload = jwt.verify(token, env.jwtSecret);
    if (payload.purpose !== 'checkin') throw new Error('wrong purpose');
    return payload.sub;
  } catch {
    throw new HttpError(400, 'This QR code is not valid or has expired. Ask the member to refresh their QR page.');
  }
}
