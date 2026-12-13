import { prisma } from '../config/prisma';
import { bookingRepository } from '../repositories/bookingRepository';
import { eventRepository } from '../repositories/eventRepository';
import type { Db } from '../repositories/types';
import { ConflictError, ForbiddenError, NotFoundError } from '../utils/errors';

export const bookingService = {
  /**
   * Books tickets inside ONE database transaction:
   *   1. atomically reserve seats (conditional UPDATE ... RETURNING price)
   *   2. insert the booking using that returned price
   * If anything fails the transaction rolls back, so seats can never be consumed without a booking.
   */
  async book(userId: string, eventId: string, tickets: number) {
    return prisma.$transaction(async (tx) => {
      const reserved = await eventRepository.reserveSeats(eventId, tickets, tx);
      if (reserved.length === 0) {
        // Nothing was modified. Work out *why* so the client gets a precise error.
        throw await this.explainReservationFailure(eventId, tickets, tx);
      }
      const totalPrice = reserved[0].ticketPrice.mul(tickets); // price at the moment of booking
      return bookingRepository.create({ userId, eventId, tickets, totalPrice }, tx);
    });
  },

  async explainReservationFailure(eventId: string, tickets: number, db: Db): Promise<Error> {
    const event = await eventRepository.findById(eventId, db);
    if (!event) return new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    if (event.startsAt.getTime() <= Date.now()) {
      return new ConflictError(
        'EVENT_STARTED',
        'This event has already started and can no longer be booked',
      );
    }
    if (event.seatsAvailable === 0) return new ConflictError('SOLD_OUT', 'This event is sold out');
    return new ConflictError(
      'INSUFFICIENT_SEATS',
      `Only ${event.seatsAvailable} seat${event.seatsAvailable === 1 ? '' : 's'} left; you requested ${tickets}`,
    );
  },

  listForUser: (userId: string) => bookingRepository.findByUser(userId),

  async cancel(userId: string, bookingId: string) {
    const booking = await bookingRepository.findByIdWithEvent(bookingId);
    if (!booking) throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
    if (booking.userId !== userId) {
      throw new ForbiddenError('You can only cancel your own bookings', 'NOT_BOOKING_OWNER');
    }
    if (booking.status === 'CANCELLED') {
      throw new ConflictError('ALREADY_CANCELLED', 'This booking has already been cancelled');
    }
    if (booking.event.startsAt.getTime() <= Date.now()) {
      throw new ConflictError(
        'EVENT_STARTED',
        'This event has already started; the booking can no longer be cancelled',
      );
    }

    await prisma.$transaction(async (tx) => {
      // The conditional update is the real guard against double-cancel races.
      if (!(await bookingRepository.cancelIfConfirmed(bookingId, tx))) {
        throw new ConflictError('ALREADY_CANCELLED', 'This booking has already been cancelled');
      }
      await eventRepository.restoreSeats(booking.eventId, booking.tickets, tx);
    });

    return (await bookingRepository.findByIdWithEvent(bookingId))!;
  },

  async addSeats(eventId: string, seats: number) {
    if (!(await eventRepository.findById(eventId))) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }
    return eventRepository.addSeats(eventId, seats);
  },
};
