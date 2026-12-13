import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import type {
  CreateEventInput,
  SearchEventsInput,
  UpdateEventInput,
} from '../validators/event.validators';
import type { Db } from './types';

export const eventRepository = {
  findById: (id: string, db: Db = prisma) => db.event.findUnique({ where: { id } }),

  findByCode: (code: string, db: Db = prisma) => db.event.findUnique({ where: { code } }),

  create: (data: CreateEventInput, db: Db = prisma) => db.event.create({ data }),

  update: (id: string, data: UpdateEventInput, db: Db = prisma) =>
    db.event.update({ where: { id }, data }),

  delete: (id: string, db: Db = prisma) => db.event.delete({ where: { id } }),

  countBookings: (eventId: string, db: Db = prisma) => db.booking.count({ where: { eventId } }),

  /** Builds the WHERE clause from validated filters. Every condition is optional and AND-ed together. */
  search(filters: Partial<SearchEventsInput> = {}, db: Db = prisma) {
    const startsAt: Prisma.DateTimeFilter = {};
    if (!filters.includePast) startsAt.gt = new Date();
    if (filters.dateFrom) startsAt.gte = filters.dateFrom;
    if (filters.dateTo) startsAt.lte = filters.dateTo;

    const price: Prisma.DecimalFilter = {};
    if (filters.minPrice !== undefined) price.gte = filters.minPrice;
    if (filters.maxPrice !== undefined) price.lte = filters.maxPrice;

    const where: Prisma.EventWhereInput = {
      ...(Object.keys(startsAt).length > 0 && { startsAt }),
      ...(Object.keys(price).length > 0 && { ticketPrice: price }),
      ...(filters.name && { name: { contains: filters.name, mode: 'insensitive' } }),
      ...(filters.venue && { venue: { contains: filters.venue, mode: 'insensitive' } }),
      ...(filters.category && { category: { equals: filters.category, mode: 'insensitive' } }),
      ...(filters.q && {
        OR: [
          { name: { contains: filters.q, mode: 'insensitive' } },
          { venue: { contains: filters.q, mode: 'insensitive' } },
        ],
      }),
    };
    return db.event.findMany({ where, orderBy: { startsAt: 'asc' } });
  },

  /**
   * ATOMIC seat reservation — the heart of the overselling protection.
   *
   * A single conditional UPDATE both checks and decrements. PostgreSQL takes a row lock for the
   * UPDATE, so concurrent requests queue up on that row; each waiter re-evaluates the WHERE clause
   * against the freshly committed seat count. Therefore two requests can never both consume the
   * last seat. It also returns the ticket price that was in force at that very instant, so the
   * booking total can never mix an old price with a new reservation.
   *
   * The event-started check uses the database clock (UTC) so app-server clock skew is irrelevant.
   * Returns an empty array when the reservation was not possible (the caller works out why).
   */
  async reserveSeats(
    eventId: string,
    tickets: number,
    db: Db,
  ): Promise<{ ticketPrice: Prisma.Decimal }[]> {
    const rows = await db.$queryRaw<{ ticketPrice: Prisma.Decimal | string }[]>`
      UPDATE "Event"
      SET "seatsAvailable" = "seatsAvailable" - ${tickets},
          "updatedAt" = (NOW() AT TIME ZONE 'UTC')
      WHERE "id" = ${eventId}
        AND "seatsAvailable" >= ${tickets}
        AND "startsAt" > (NOW() AT TIME ZONE 'UTC')
      RETURNING "ticketPrice"`;
    return rows.map((r) => ({ ticketPrice: new Prisma.Decimal(String(r.ticketPrice)) }));
  },

  /** Atomic increment (no read-modify-write) used for cancellations. */
  restoreSeats: (eventId: string, tickets: number, db: Db) =>
    db.event.update({ where: { id: eventId }, data: { seatsAvailable: { increment: tickets } } }),

  /** Atomic increment used by the admin "add seats" action. */
  addSeats: (eventId: string, seats: number, db: Db = prisma) =>
    db.event.update({ where: { id: eventId }, data: { seatsAvailable: { increment: seats } } }),
};
