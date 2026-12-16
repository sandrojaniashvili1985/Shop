import type { ErrorRequestHandler, RequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import multer from 'multer';
import { ZodError } from 'zod';
import type { ApiError } from '@shop/shared';
import { isProduction, isTest } from '../config/env';
import { AppError } from '../lib/errors';

export const apiNotFound: RequestHandler = (req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}`, code: 'NOT_FOUND' });
};

export function zodDetails(error: ZodError) {
  const details: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length ? issue.path.map(String).join('.') : '_root';
    (details[key] ??= []).push(issue.message);
  }
  return details;
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);

  let status = 500;
  let body: ApiError = { message: 'Something went wrong. Please try again later.', code: 'INTERNAL_ERROR' };

  if (err instanceof AppError) {
    status = err.status;
    body = { message: err.message };
    if (err.code) body.code = err.code;
    if (err.details) body.details = err.details;
  } else if (err instanceof ZodError) {
    status = 400;
    body = { message: 'Validation failed', code: 'VALIDATION_ERROR', details: zodDetails(err) };
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = (err.meta?.target as string[] | string | undefined) ?? 'value';
      const fields = Array.isArray(target) ? target.join(', ') : target;
      status = 409;
      body = { message: `A record with this ${fields} already exists`, code: 'CONFLICT' };
    } else if (err.code === 'P2025') {
      status = 404;
      body = { message: 'Not found', code: 'NOT_FOUND' };
    } else if (err.code === 'P2003') {
      status = 409;
      body = { message: 'This record is referenced by other data', code: 'CONFLICT' };
    }
  } else if (err instanceof multer.MulterError) {
    status = 400;
    body = {
      message: err.code === 'LIMIT_FILE_SIZE' ? 'Image must be 5MB or smaller' : err.message,
      code: 'UPLOAD_ERROR',
    };
  } else if (err && typeof err === 'object' && 'type' in err) {
    if (err.type === 'entity.parse.failed') {
      status = 400;
      body = { message: 'Malformed JSON body', code: 'BAD_REQUEST' };
    } else if (err.type === 'entity.too.large') {
      status = 413;
      body = { message: 'Request body is too large', code: 'PAYLOAD_TOO_LARGE' };
    }
  }

  if (status >= 500) {
    if (!isTest) console.error(err);
    if (!isProduction && err instanceof Error) body.message = err.message || body.message;
  }

  res.status(status).json(body);
};
