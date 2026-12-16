import jwt from 'jsonwebtoken';
import type { Role } from '@shop/shared';
import { env } from '../config/env';

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

export interface AccessTokenPayload {
  sub: string;
  role: Role;
}

export function signAccessToken(user: { id: string; role: Role }) {
  return jwt.sign({ role: user.role }, env.JWT_ACCESS_SECRET, {
    subject: user.id,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload | null {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
    if (typeof decoded === 'string' || !decoded.sub) return null;
    const role = decoded.role === 'ADMIN' ? 'ADMIN' : 'USER';
    return { sub: decoded.sub, role };
  } catch {
    return null;
  }
}
