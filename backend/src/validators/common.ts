import { z } from 'zod';

/** Query strings arrive as '' when a form field is left blank; treat that as "not provided". */
export const emptyToUndefined = (value: unknown) => (value === '' ? undefined : value);

export const optionalQueryString = z.preprocess(
  emptyToUndefined,
  z.string().trim().min(1).max(100).optional(),
);
export const optionalQueryNumber = z.preprocess(
  emptyToUndefined,
  z.coerce.number().min(0).max(1_000_000).optional(),
);
export const optionalQueryDate = z.preprocess(emptyToUndefined, z.coerce.date().optional());
