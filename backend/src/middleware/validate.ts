import type { RequestHandler } from 'express';
import type { ZodTypeAny } from 'zod';
import { ValidationError } from '../utils/errors';

type Source = 'body' | 'query';

/** Validates (and replaces) req.body / req.query with the parsed, typed, normalised value. */
export const validate =
  (schema: ZodTypeAny, source: Source = 'body'): RequestHandler =>
  (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      }));
      return next(new ValidationError(details[0]?.message ?? 'Invalid request', details));
    }
    if (source === 'body') {
      req.body = result.data;
    } else {
      // Express 5 makes req.query read-only; stash the parsed value on a dedicated property instead.
      (req as unknown as { validatedQuery: unknown }).validatedQuery = result.data;
    }
    next();
  };

export const getValidatedQuery = <T>(req: unknown): T =>
  (req as { validatedQuery: T }).validatedQuery;
