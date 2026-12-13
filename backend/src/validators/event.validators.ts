import { z } from 'zod';
import { optionalQueryDate, optionalQueryNumber, optionalQueryString } from './common';

/** Prices are money: a non-negative number with at most two decimal places. */
const price = z
  .number({ invalid_type_error: 'Ticket price must be a number' })
  .min(0, 'Ticket price cannot be negative')
  .max(1_000_000)
  .refine(
    (v) => /^\d+(\.\d{1,2})?$/.test(String(v)),
    'Ticket price may have at most 2 decimal places',
  );

const futureDate = z.coerce
  .date({
    invalid_type_error: 'A valid date and time is required',
    required_error: 'Date and time is required',
  })
  .refine((d) => d.getTime() > Date.now(), 'Event date and time must be in the future');

const eventFields = {
  code: z
    .string()
    .trim()
    .min(1, 'Event code is required')
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, 'Event code may contain only letters, digits, "-" and "_"')
    .transform((c) => c.toUpperCase()), // normalise so "rock-1" and "ROCK-1" cannot coexist
  name: z.string().trim().min(1, 'Name is required').max(120),
  description: z.string().trim().max(2000).default(''),
  venue: z.string().trim().min(1, 'Venue is required').max(120),
  category: z.string().trim().min(1, 'Category is required').max(50),
  imageUrl: z
    .string()
    .trim()
    .url()
    .max(500)
    .refine((u) => /^https?:\/\//i.test(u), 'Image URL must be http(s)')
    .nullish(),
  startsAt: futureDate,
  ticketPrice: price,
};

export const createEventSchema = z.object({
  ...eventFields,
  seatsAvailable: z
    .number({ invalid_type_error: 'Seats must be a whole number' })
    .int('Seats must be a whole number')
    .min(0)
    .max(1_000_000),
});

/** Seats are deliberately excluded: use POST /events/:id/add-seats so inventory changes stay explicit. */
export const updateEventSchema = z
  .object({
    code: eventFields.code,
    name: eventFields.name,
    description: z.string().trim().max(2000),
    venue: eventFields.venue,
    category: eventFields.category,
    imageUrl: eventFields.imageUrl,
    startsAt: eventFields.startsAt,
    ticketPrice: eventFields.ticketPrice,
  })
  .partial()
  .strict('Unknown field: seats can only be changed through the add-seats endpoint')
  .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update');

export const searchEventsSchema = z
  .object({
    q: optionalQueryString,
    name: optionalQueryString,
    venue: optionalQueryString,
    category: optionalQueryString,
    dateFrom: optionalQueryDate,
    dateTo: optionalQueryDate,
    minPrice: optionalQueryNumber,
    maxPrice: optionalQueryNumber,
    includePast: z.preprocess((v) => v === 'true' || v === true, z.boolean()).default(false),
  })
  .refine((v) => v.minPrice === undefined || v.maxPrice === undefined || v.minPrice <= v.maxPrice, {
    message: 'minPrice cannot be greater than maxPrice',
    path: ['minPrice'],
  })
  .refine((v) => !v.dateFrom || !v.dateTo || v.dateFrom <= v.dateTo, {
    message: 'dateFrom cannot be after dateTo',
    path: ['dateFrom'],
  });

export const listEventsSchema = z.object({
  includePast: z.preprocess((v) => v === 'true' || v === true, z.boolean()).default(false),
});

export const addSeatsSchema = z.object({
  seats: z
    .number({
      invalid_type_error: 'Seats must be a whole number',
      required_error: 'Seats is required',
    })
    .int('Seats must be a whole number')
    .min(1, 'Seats must be at least 1')
    .max(1_000_000),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchEventsInput = z.infer<typeof searchEventsSchema>;
