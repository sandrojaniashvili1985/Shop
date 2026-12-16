import type { NextFunction, Request, Response } from 'express';
import type { Role } from '@shop/shared';
import { ACCESS_COOKIE } from '../lib/cookies';
import { forbidden, unauthorized } from '../lib/errors';
import { verifyAccessToken } from '../lib/jwt';

function readToken(req: Request): string | undefined {
  const cookie = req.cookies?.[ACCESS_COOKIE];
  if (typeof cookie === 'string' && cookie) return cookie;
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return undefined;
}

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const token = readToken(req);
  const payload = token ? verifyAccessToken(token) : null;
  if (!payload) return next(unauthorized());
  req.user = { id: payload.sub, role: payload.role };
  next();
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = readToken(req);
  const payload = token ? verifyAccessToken(token) : null;
  if (payload) req.user = { id: payload.sub, role: payload.role };
  next();
}

export function requireRole(role: Role) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (req.user.role !== role) return next(forbidden());
    next();
  };
}

/** Returns the authenticated user id (only call after `authenticate`). */
export function userId(req: Request) {
  if (!req.user) throw unauthorized();
  return req.user.id;
}
