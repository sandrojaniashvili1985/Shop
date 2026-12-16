import type { NextFunction, Request, Response } from 'express';
import type { z } from 'zod';

interface Schemas {
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
}

/**
 * Validates request parts with Zod. Parsed body replaces `req.body`; parsed query/params are stored on
 * `res.locals.query` / `res.locals.params` (Express 5's `req.query` is a read-only getter).
 * Zod errors are forwarded to the error handler, which formats them as VALIDATION_ERROR responses.
 */
export function validate(schemas: Schemas) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (schemas.params) res.locals.params = schemas.params.parse(req.params);
    if (schemas.query) res.locals.query = schemas.query.parse(req.query);
    if (schemas.body) req.body = schemas.body.parse(req.body ?? {});
    next();
  };
}
