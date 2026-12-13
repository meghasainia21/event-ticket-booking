import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../app';
import { prisma } from '../config/prisma';
import { createEvent, createUserWithToken, HOUR, inFuture, inPast, resetDb } from './helpers';

const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
const seatsOf = async (id: string) =>
  (await prisma.event.findUniqueOrThrow({ where: { id } })).seatsAvailable;
const book = (eventId: string, token: string, body: unknown) =>
  request(app)
    .post(`/api/events/${eventId}/book`)
    .set(auth(token))
    .send(body as object);

let user: Awaited<ReturnType<typeof createUserWithToken>>;
let admin: Awaited<ReturnType<typeof createUserWithToken>>;

beforeEach(async () => {
  await resetDb();
  user = await createUserWithToken('USER');
  admin = await createUserWithToken('ADMIN');
});

describe('POST /api/events/:id/book — success path', () => {
  it('books tickets, decreases seats and stores a complete booking record', async () => {
    const event = await createEvent({ ticketPrice: 25.5, seatsAvailable: 10 });
    const before = Date.now();
    const res = await book(event.id, user.token, { tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      userId: user.user.id,
      eventId: event.id,
      tickets: 3,
      totalPrice: 76.5,
      status: 'CONFIRMED',
    });
    expect(new Date(res.body.data.bookedAt).getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(await seatsOf(event.id)).toBe(7);

    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: res.body.data.id } });
    expect(stored.status).toBe('CONFIRMED');
    expect(Number(stored.totalPrice)).toBe(76.5);
  });

  it('allows booking exactly all remaining seats (sold out afterwards)', async () => {
    const event = await createEvent({ seatsAvailable: 4 });
    expect((await book(event.id, user.token, { tickets: 4 })).status).toBe(201);
    expect(await seatsOf(event.id)).toBe(0);
  });

  it('keeps the price at time of booking even if the ticket price changes later', async () => {
    const event = await createEvent({ ticketPrice: 20, seatsAvailable: 10 });
    const booked = await book(event.id, user.token, { tickets: 2 });
    expect(booked.body.data.totalPrice).toBe(40);

    await request(app)
      .put(`/api/events/${event.id}`)
      .set(auth(admin.token))
      .send({ ticketPrice: 99 });
    const mine = await request(app).get('/api/bookings/me').set(auth(user.token));
    expect(mine.body.data[0].totalPrice).toBe(40);

    const second = await book(event.id, user.token, { tickets: 1 });
    expect(second.body.data.totalPrice).toBe(99);
  });

  it('requires authentication (401)', async () => {
    const event = await createEvent();
    expect(
      (await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 })).status,
    ).toBe(401);
  });

  it('returns 404 for an unknown event', async () => {
    const res = await book('00000000-0000-0000-0000-000000000000', user.token, { tickets: 1 });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('EVENT_NOT_FOUND');
  });
});

describe('POST /api/events/:id/book — rejected requests never change seats', () => {
  it.each([
    ['zero', { tickets: 0 }],
    ['negative', { tickets: -2 }],
    ['fractional', { tickets: 1.5 }],
    ['string', { tickets: '2' }],
    ['null', { tickets: null }],
    ['missing', {}],
    ['NaN-like string', { tickets: 'abc' }],
  ])('rejects %s ticket count with 400', async (_label, body) => {
    const event = await createEvent({ seatsAvailable: 10 });
    const res = await book(event.id, user.token, body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await seatsOf(event.id)).toBe(10);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('rejects more tickets than available (409) and leaves seats untouched', async () => {
    const event = await createEvent({ seatsAvailable: 3 });
    const res = await book(event.id, user.token, { tickets: 4 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_SEATS');
    expect(await seatsOf(event.id)).toBe(3);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('rejects booking a sold-out event (409 SOLD_OUT)', async () => {
    const event = await createEvent({ seatsAvailable: 0 });
    const res = await book(event.id, user.token, { tickets: 1 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SOLD_OUT');
    expect(await seatsOf(event.id)).toBe(0);
  });

  it('rejects booking a past event (409 EVENT_STARTED) and leaves seats untouched', async () => {
    const event = await createEvent({ startsAt: inPast(HOUR), seatsAvailable: 10 });
    const res = await book(event.id, user.token, { tickets: 1 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_STARTED');
    expect(await seatsOf(event.id)).toBe(10);
    expect(await prisma.booking.count()).toBe(0);
  });
});

describe('Concurrent bookings (race conditions)', () => {
  it('never oversells: 12 users race for the last 5 single tickets', async () => {
    const event = await createEvent({ seatsAvailable: 5 });
    const users = await Promise.all(Array.from({ length: 12 }, () => createUserWithToken()));

    const results = await Promise.all(users.map((u) => book(event.id, u.token, { tickets: 1 })));

    const ok = results.filter((r) => r.status === 201);
    const rejected = results.filter((r) => r.status === 409);
    expect(ok).toHaveLength(5);
    expect(rejected).toHaveLength(7);
    expect(await seatsOf(event.id)).toBe(0);
    expect(await prisma.booking.count({ where: { eventId: event.id, status: 'CONFIRMED' } })).toBe(
      5,
    );
  });

  it('only one of several multi-ticket requests wins when seats cannot cover them all', async () => {
    const event = await createEvent({ seatsAvailable: 3 });
    const users = await Promise.all(Array.from({ length: 6 }, () => createUserWithToken()));

    const results = await Promise.all(users.map((u) => book(event.id, u.token, { tickets: 2 })));

    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(await seatsOf(event.id)).toBe(1);
    expect(await prisma.booking.count()).toBe(1);
  });
});

describe('POST /api/events/:id/add-seats', () => {
  it('lets an admin add seats', async () => {
    const event = await createEvent({ seatsAvailable: 10 });
    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set(auth(admin.token))
      .send({ seats: 50 });
    expect(res.status).toBe(200);
    expect(res.body.data.seatsAvailable).toBe(60);
    expect(await seatsOf(event.id)).toBe(60);
  });

  it('forbids normal users (403) and anonymous callers (401)', async () => {
    const event = await createEvent();
    expect(
      (
        await request(app)
          .post(`/api/events/${event.id}/add-seats`)
          .set(auth(user.token))
          .send({ seats: 5 })
      ).status,
    ).toBe(403);
    expect(
      (await request(app).post(`/api/events/${event.id}/add-seats`).send({ seats: 5 })).status,
    ).toBe(401);
  });

  it.each([[0], [-5], [2.5], ['10'], [null]])(
    'rejects invalid seats value %s (400)',
    async (seats) => {
      const event = await createEvent({ seatsAvailable: 10 });
      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set(auth(admin.token))
        .send({ seats });
      expect(res.status).toBe(400);
      expect(await seatsOf(event.id)).toBe(10);
    },
  );

  it('returns 404 for an unknown event', async () => {
    const res = await request(app)
      .post('/api/events/00000000-0000-0000-0000-000000000000/add-seats')
      .set(auth(admin.token))
      .send({ seats: 5 });
    expect(res.status).toBe(404);
  });

  it('makes a sold-out event bookable again', async () => {
    const event = await createEvent({ seatsAvailable: 0 });
    await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set(auth(admin.token))
      .send({ seats: 2 });
    expect((await book(event.id, user.token, { tickets: 2 })).status).toBe(201);
  });
});

describe('GET /api/bookings/me', () => {
  it('lists only my bookings (newest first) with event details', async () => {
    const other = await createUserWithToken();
    const e1 = await createEvent({ name: 'First' });
    const e2 = await createEvent({ name: 'Second' });
    await book(e1.id, user.token, { tickets: 1 });
    await book(e2.id, user.token, { tickets: 2 });
    await book(e1.id, other.token, { tickets: 1 });

    const res = await request(app).get('/api/bookings/me').set(auth(user.token));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[0].event.name).toBe('Second');
    expect(res.body.data[1].event.name).toBe('First');
    expect(res.body.data.every((b: { userId: string }) => b.userId === user.user.id)).toBe(true);
    expect(res.body.data[0]).toHaveProperty('canCancel', true);
  });

  it('flags canCancel=false for cancelled bookings and started events', async () => {
    const event = await createEvent();
    const booked = await book(event.id, user.token, { tickets: 1 });
    await prisma.event.update({ where: { id: event.id }, data: { startsAt: inPast(HOUR) } });
    const res = await request(app).get('/api/bookings/me').set(auth(user.token));
    expect(res.body.data[0].id).toBe(booked.body.data.id);
    expect(res.body.data[0].canCancel).toBe(false);
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  const cancel = (id: string, token: string) =>
    request(app).post(`/api/bookings/${id}/cancel`).set(auth(token));

  it('cancels a booking, marks it CANCELLED and restores the seats', async () => {
    const event = await createEvent({ seatsAvailable: 10 });
    const booked = await book(event.id, user.token, { tickets: 4 });
    expect(await seatsOf(event.id)).toBe(6);

    const res = await cancel(booked.body.data.id, user.token);
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('CANCELLED');
    expect(await seatsOf(event.id)).toBe(10);
    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: booked.body.data.id } });
    expect(stored.status).toBe('CANCELLED');
    expect(stored.cancelledAt).not.toBeNull();
  });

  it("forbids cancelling someone else's booking (403) without changing anything", async () => {
    const other = await createUserWithToken();
    const event = await createEvent({ seatsAvailable: 10 });
    const booked = await book(event.id, user.token, { tickets: 2 });

    const res = await cancel(booked.body.data.id, other.token);
    expect(res.status).toBe(403);
    expect(await seatsOf(event.id)).toBe(8);
    expect(
      (await prisma.booking.findUniqueOrThrow({ where: { id: booked.body.data.id } })).status,
    ).toBe('CONFIRMED');
  });

  it('even an admin cannot cancel another user’s booking', async () => {
    const event = await createEvent();
    const booked = await book(event.id, user.token, { tickets: 1 });
    expect((await cancel(booked.body.data.id, admin.token)).status).toBe(403);
  });

  it('returns 404 for an unknown booking and 401 when unauthenticated', async () => {
    expect((await cancel('00000000-0000-0000-0000-000000000000', user.token)).status).toBe(404);
    expect((await request(app).post('/api/bookings/abc/cancel')).status).toBe(401);
  });

  it('rejects cancelling twice (409) and restores seats only once', async () => {
    const event = await createEvent({ seatsAvailable: 10 });
    const booked = await book(event.id, user.token, { tickets: 3 });
    expect((await cancel(booked.body.data.id, user.token)).status).toBe(200);

    const second = await cancel(booked.body.data.id, user.token);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('ALREADY_CANCELLED');
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('restores seats exactly once when the same cancellation is fired concurrently', async () => {
    const event = await createEvent({ seatsAvailable: 10 });
    const booked = await book(event.id, user.token, { tickets: 3 });

    const results = await Promise.all(
      Array.from({ length: 6 }, () => cancel(booked.body.data.id, user.token)),
    );

    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(5);
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('rejects cancellation once the event has started (409) and keeps the seats taken', async () => {
    const event = await createEvent({ seatsAvailable: 10 });
    const booked = await book(event.id, user.token, { tickets: 2 });
    await prisma.event.update({ where: { id: event.id }, data: { startsAt: inPast(HOUR) } });

    const res = await cancel(booked.body.data.id, user.token);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_STARTED');
    expect(await seatsOf(event.id)).toBe(8);
    expect(
      (await prisma.booking.findUniqueOrThrow({ where: { id: booked.body.data.id } })).status,
    ).toBe('CONFIRMED');
  });

  it('allows a cancelled seat to be re-booked by someone else', async () => {
    const other = await createUserWithToken();
    const event = await createEvent({ seatsAvailable: 1, startsAt: inFuture(2 * HOUR) });
    const first = await book(event.id, user.token, { tickets: 1 });
    expect((await book(event.id, other.token, { tickets: 1 })).status).toBe(409);
    await cancel(first.body.data.id, user.token);
    expect((await book(event.id, other.token, { tickets: 1 })).status).toBe(201);
  });
});

describe('Platform behaviour', () => {
  it('returns a JSON 404 for unknown routes and a 400 for malformed JSON', async () => {
    const notFound = await request(app).get('/api/nope');
    expect(notFound.status).toBe(404);
    expect(notFound.body.error.code).toBe('NOT_FOUND');
    const bad = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{bad json');
    expect(bad.status).toBe(400);
  });

  it('exposes a health endpoint', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});
