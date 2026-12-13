import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../app';
import { prisma } from '../config/prisma';
import {
  createEvent,
  createUser,
  createUserWithToken,
  DAY,
  inFuture,
  inPast,
  resetDb,
  validEventPayload,
} from './helpers';

let adminToken: string;
let userToken: string;
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

beforeEach(async () => {
  await resetDb();
  adminToken = (await createUserWithToken('ADMIN')).token;
  userToken = (await createUserWithToken('USER')).token;
});

describe('POST /api/events (create)', () => {
  it('creates an event with all required fields (admin)', async () => {
    const payload = validEventPayload({ code: 'ROCK-1' });
    const res = await request(app).post('/api/events').set(auth(adminToken)).send(payload);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      code: 'ROCK-1',
      name: 'Rock Night',
      venue: 'City Arena',
      category: 'concert',
      ticketPrice: 49.99,
      seatsAvailable: 120,
    });
    expect(res.body.data.id).toEqual(expect.any(String));
    expect(new Date(res.body.data.startsAt).toISOString()).toBe(payload.startsAt);
  });

  it('rejects an anonymous caller (401) and a normal user (403)', async () => {
    expect((await request(app).post('/api/events').send(validEventPayload())).status).toBe(401);
    expect(
      (await request(app).post('/api/events').set(auth(userToken)).send(validEventPayload()))
        .status,
    ).toBe(403);
  });

  it('rejects a duplicate event code with 409 and a clear message', async () => {
    await createEvent({ code: 'DUP-1' });
    const res = await request(app)
      .post('/api/events')
      .set(auth(adminToken))
      .send(validEventPayload({ code: 'DUP-1' }));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_CODE_TAKEN');
    expect(res.body.error.message).toMatch(/DUP-1/);
    expect(await prisma.event.count()).toBe(1);
  });

  it.each([
    ['missing name', { name: '' }],
    ['negative price', { ticketPrice: -5 }],
    ['non-numeric price', { ticketPrice: 'free' }],
    ['fractional seats', { seatsAvailable: 10.5 }],
    ['negative seats', { seatsAvailable: -1 }],
    ['invalid date', { startsAt: 'tomorrow-ish' }],
    ['date in the past', { startsAt: inPast().toISOString() }],
    ['empty code', { code: '' }],
    ['price with 3 decimals', { ticketPrice: 10.123 }],
  ])('rejects %s with 400', async (_label, patch) => {
    const res = await request(app)
      .post('/api/events')
      .set(auth(adminToken))
      .send(validEventPayload(patch));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/events (list upcoming)', () => {
  it('returns only upcoming events ordered by start date, and is public', async () => {
    await createEvent({ code: 'LATE', startsAt: inFuture(10 * DAY) });
    await createEvent({ code: 'SOON', startsAt: inFuture(1 * DAY) });
    await createEvent({ code: 'OLD', startsAt: inPast(DAY) });
    const res = await request(app).get('/api/events');
    expect(res.status).toBe(200);
    expect(res.body.data.map((e: { code: string }) => e.code)).toEqual(['SOON', 'LATE']);
  });

  it('includes past events when includePast=true', async () => {
    await createEvent({ code: 'OLD', startsAt: inPast(DAY) });
    await createEvent({ code: 'NEW' });
    const res = await request(app).get('/api/events?includePast=true');
    expect(res.body.data).toHaveLength(2);
  });
});

describe('GET /api/events/:id', () => {
  it('returns the event, or 404 when it does not exist', async () => {
    const event = await createEvent();
    expect((await request(app).get(`/api/events/${event.id}`)).body.data.id).toBe(event.id);
    const missing = await request(app).get('/api/events/00000000-0000-0000-0000-000000000000');
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('EVENT_NOT_FOUND');
  });
});

describe('GET /api/events/search', () => {
  beforeEach(async () => {
    await createEvent({
      code: 'A',
      name: 'Rock Revolution',
      venue: 'Wembley Stadium',
      category: 'concert',
      ticketPrice: 100,
      startsAt: inFuture(5 * DAY),
    });
    await createEvent({
      code: 'B',
      name: 'Tech Summit',
      venue: 'Convention Centre',
      category: 'conference',
      ticketPrice: 300,
      startsAt: inFuture(20 * DAY),
    });
    await createEvent({
      code: 'C',
      name: 'Derby Day',
      venue: 'Wembley Stadium',
      category: 'sports',
      ticketPrice: 40,
      startsAt: inFuture(10 * DAY),
    });
    await createEvent({
      code: 'D',
      name: 'Hamlet',
      venue: 'Globe Theatre',
      category: 'theatre',
      ticketPrice: 70,
      startsAt: inFuture(15 * DAY),
    });
    await createEvent({
      code: 'OLD',
      name: 'Rock Past',
      venue: 'Wembley Stadium',
      category: 'concert',
      startsAt: inPast(DAY),
    });
  });
  const codes = (res: request.Response) =>
    res.body.data.map((e: { code: string }) => e.code).sort();

  it('filters by name (case-insensitive, partial)', async () => {
    expect(codes(await request(app).get('/api/events/search?name=rock'))).toEqual(['A']);
  });
  it('filters by venue', async () => {
    expect(codes(await request(app).get('/api/events/search?venue=wembley'))).toEqual(['A', 'C']);
  });
  it('filters by category (case-insensitive)', async () => {
    expect(codes(await request(app).get('/api/events/search?category=Theatre'))).toEqual(['D']);
  });
  it('filters by date range', async () => {
    const from = inFuture(8 * DAY).toISOString();
    const to = inFuture(16 * DAY).toISOString();
    const res = await request(app).get(`/api/events/search?dateFrom=${from}&dateTo=${to}`);
    expect(codes(res)).toEqual(['C', 'D']);
  });
  it('filters by price range', async () => {
    expect(codes(await request(app).get('/api/events/search?minPrice=50&maxPrice=150'))).toEqual([
      'A',
      'D',
    ]);
  });
  it('supports a free-text q matching name or venue', async () => {
    expect(codes(await request(app).get('/api/events/search?q=globe'))).toEqual(['D']);
    expect(codes(await request(app).get('/api/events/search?q=derby'))).toEqual(['C']);
  });
  it('combines filters with AND semantics', async () => {
    expect(
      codes(await request(app).get('/api/events/search?venue=wembley&category=sports')),
    ).toEqual(['C']);
  });
  it('treats SQL-looking input as plain text (no injection)', async () => {
    const res = await request(app).get("/api/events/search?name=' OR 1=1 --");
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });
  it('rejects an inverted price range or date range with 400', async () => {
    expect((await request(app).get('/api/events/search?minPrice=200&maxPrice=10')).status).toBe(
      400,
    );
    const a = inFuture(10 * DAY).toISOString();
    const b = inFuture(2 * DAY).toISOString();
    expect((await request(app).get(`/api/events/search?dateFrom=${a}&dateTo=${b}`)).status).toBe(
      400,
    );
  });
  it('rejects non-numeric prices with 400', async () => {
    expect((await request(app).get('/api/events/search?minPrice=abc')).status).toBe(400);
  });
});

describe('PUT /api/events/:id (update)', () => {
  it('updates event details (admin)', async () => {
    const event = await createEvent({ code: 'U1' });
    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set(auth(adminToken))
      .send({ name: 'Renamed', ticketPrice: 75.5, venue: 'New Venue' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      name: 'Renamed',
      ticketPrice: 75.5,
      venue: 'New Venue',
      code: 'U1',
    });
  });

  it('allows keeping the same code on the same event', async () => {
    const event = await createEvent({ code: 'SAME' });
    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set(auth(adminToken))
      .send({ code: 'SAME', name: 'x' });
    expect(res.status).toBe(200);
  });

  it('rejects changing the code to one used by another event (409)', async () => {
    await createEvent({ code: 'TAKEN' });
    const event = await createEvent({ code: 'MINE' });
    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set(auth(adminToken))
      .send({ code: 'TAKEN' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_CODE_TAKEN');
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).code).toBe('MINE');
  });

  it('returns 404 for an unknown event and 403 for a normal user', async () => {
    const event = await createEvent();
    expect(
      (
        await request(app)
          .put('/api/events/00000000-0000-0000-0000-000000000000')
          .set(auth(adminToken))
          .send({ name: 'x' })
      ).status,
    ).toBe(404);
    expect(
      (await request(app).put(`/api/events/${event.id}`).set(auth(userToken)).send({ name: 'x' }))
        .status,
    ).toBe(403);
  });

  it('rejects invalid values and empty updates (400)', async () => {
    const event = await createEvent();
    expect(
      (
        await request(app)
          .put(`/api/events/${event.id}`)
          .set(auth(adminToken))
          .send({ ticketPrice: -1 })
      ).status,
    ).toBe(400);
    expect(
      (await request(app).put(`/api/events/${event.id}`).set(auth(adminToken)).send({})).status,
    ).toBe(400);
  });

  it('cannot change seatsAvailable directly (must use add-seats)', async () => {
    const event = await createEvent({ seatsAvailable: 10 });
    await request(app)
      .put(`/api/events/${event.id}`)
      .set(auth(adminToken))
      .send({ name: 'ok', seatsAvailable: 9999 });
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).seatsAvailable).toBe(
      10,
    );
  });
});

describe('DELETE /api/events/:id', () => {
  it('deletes an event (admin) with 204', async () => {
    const event = await createEvent();
    const res = await request(app).delete(`/api/events/${event.id}`).set(auth(adminToken));
    expect(res.status).toBe(204);
    expect(await prisma.event.count()).toBe(0);
  });

  it('returns 404 for unknown id, 403 for normal user, 401 for anonymous', async () => {
    const event = await createEvent();
    expect(
      (
        await request(app)
          .delete('/api/events/00000000-0000-0000-0000-000000000000')
          .set(auth(adminToken))
      ).status,
    ).toBe(404);
    expect((await request(app).delete(`/api/events/${event.id}`).set(auth(userToken))).status).toBe(
      403,
    );
    expect((await request(app).delete(`/api/events/${event.id}`)).status).toBe(401);
  });

  it('refuses to delete an event that has bookings (409) to preserve booking history', async () => {
    const event = await createEvent();
    const user = await createUser();
    await prisma.booking.create({
      data: { userId: user.id, eventId: event.id, tickets: 1, totalPrice: 50 },
    });
    const res = await request(app).delete(`/api/events/${event.id}`).set(auth(adminToken));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_HAS_BOOKINGS');
  });
});
