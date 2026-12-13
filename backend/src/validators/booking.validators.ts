import { z } from 'zod';

export const bookTicketsSchema = z.object({
  tickets: z
    .number({
      invalid_type_error: 'Tickets must be a whole number of at least 1',
      required_error: 'Tickets is required',
    })
    .int('Tickets must be a whole number of at least 1')
    .min(1, 'Tickets must be a whole number of at least 1')
    .max(1000, 'Too many tickets in a single booking'),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
