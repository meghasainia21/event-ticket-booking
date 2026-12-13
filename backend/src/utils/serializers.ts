import type { Booking, Event, Prisma, User } from '@prisma/client';

const toNumber = (value: Prisma.Decimal | number | string): number => Number(value);

export function presentUser(user: Pick<User, 'id' | 'name' | 'email' | 'role' | 'createdAt'>) {
  // Explicit allow-list: passwordHash can never leak by accident.
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export function presentEvent(event: Event) {
  return {
    id: event.id,
    code: event.code,
    name: event.name,
    description: event.description,
    venue: event.venue,
    category: event.category,
    imageUrl: event.imageUrl,
    startsAt: event.startsAt,
    ticketPrice: toNumber(event.ticketPrice),
    seatsAvailable: event.seatsAvailable,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

export type BookingWithEvent = Booking & { event: Event };

export function presentBooking(booking: BookingWithEvent, now = new Date()) {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    totalPrice: toNumber(booking.totalPrice),
    status: booking.status,
    bookedAt: booking.bookedAt,
    cancelledAt: booking.cancelledAt,
    // Drives the "Cancel" button in the UI; the server re-checks the rule on every cancel call.
    canCancel: booking.status === 'CONFIRMED' && booking.event.startsAt > now,
    event: presentEvent(booking.event),
  };
}
