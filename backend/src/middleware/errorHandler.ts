import { Prisma } from '@prisma/client';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { env } from '../config/env';
import { AppError, NotFoundError } from '../utils/errors';

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
};

/** Single place where every error becomes a consistent `{ error: { code, message, details? } }` response. */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    return res
      .status(err.statusCode)
      .json({ error: { code: err.code, message: err.message, details: err.details } });
  }

  // body-parser: malformed JSON or payload too large
  if (err?.type === 'entity.parse.failed') {
    return res
      .status(400)
      .json({ error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON' } });
  }
  if (err?.type === 'entity.too.large') {
    return res
      .status(413)
      .json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' } });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P2002':
        return res
          .status(409)
          .json({
            error: { code: 'DUPLICATE', message: 'A record with this value already exists' },
          });
      case 'P2025':
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Record not found' } });
      case 'P2003':
        return res
          .status(409)
          .json({
            error: {
              code: 'CONSTRAINT_VIOLATION',
              message: 'Operation conflicts with related records',
            },
          });
      default:
        break;
    }
  }

  // Unknown failure: log server-side, never leak internals to the client.
  if (env.NODE_ENV !== 'test') console.error('Unhandled error:', err);
  return res
    .status(500)
    .json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side' } });
};
