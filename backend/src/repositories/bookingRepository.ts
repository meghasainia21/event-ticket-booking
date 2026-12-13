import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { Db } from './types';

export const bookingRepository = {
  create: (
    data: { userId: string; eventId: string; tickets: number; totalPrice: Prisma.Decimal },
    db: Db = prisma,
  ) => db.booking.create({ data, include: { event: true } }),

  findByIdWithEvent: (id: string, db: Db = prisma) =>
    db.booking.findUnique({ where: { id }, include: { event: true } }),

  findByUser: (userId: string, db: Db = prisma) =>
    db.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    }),

  /**
   * Flips CONFIRMED -> CANCELLED in one conditional UPDATE. If two cancellations race, only one
   * sees `count === 1`; the other matches no row, so seats are restored exactly once.
   */
  async cancelIfConfirmed(id: string, db: Db): Promise<boolean> {
    const result = await db.booking.updateMany({
      where: { id, status: 'CONFIRMED' },
      data: { status: 'CANCELLED', cancelledAt: new Date() },
    });
    return result.count === 1;
  },
};
