import { Prisma } from '@prisma/client';
import { eventRepository } from '../repositories/eventRepository';
import { ConflictError, NotFoundError } from '../utils/errors';
import type {
  CreateEventInput,
  SearchEventsInput,
  UpdateEventInput,
} from '../validators/event.validators';

const codeTaken = (code: string) =>
  new ConflictError(
    'EVENT_CODE_TAKEN',
    `Event code "${code}" is already in use. Event codes must be unique.`,
  );

const isUniqueViolation = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';

export const eventService = {
  async create(input: CreateEventInput) {
    if (await eventRepository.findByCode(input.code)) throw codeTaken(input.code);
    try {
      return await eventRepository.create(input);
    } catch (err) {
      // Two admins creating the same code at once: the DB unique index is the final arbiter.
      if (isUniqueViolation(err)) throw codeTaken(input.code);
      throw err;
    }
  },

  list: (includePast = false) => eventRepository.search({ includePast }),

  search: (filters: SearchEventsInput) => eventRepository.search(filters),

  async getById(id: string) {
    const event = await eventRepository.findById(id);
    if (!event) throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    return event;
  },

  async update(id: string, input: UpdateEventInput) {
    await this.getById(id);
    if (input.code) {
      const existing = await eventRepository.findByCode(input.code);
      if (existing && existing.id !== id) throw codeTaken(input.code);
    }
    try {
      return await eventRepository.update(id, input);
    } catch (err) {
      if (isUniqueViolation(err) && input.code) throw codeTaken(input.code);
      throw err;
    }
  },

  async remove(id: string) {
    await this.getById(id);
    if ((await eventRepository.countBookings(id)) > 0) {
      throw new ConflictError(
        'EVENT_HAS_BOOKINGS',
        'This event has bookings and cannot be deleted. Booking history is preserved.',
      );
    }
    await eventRepository.delete(id);
  },
};
