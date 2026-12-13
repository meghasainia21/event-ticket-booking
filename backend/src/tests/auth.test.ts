import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../app';
import { prisma } from '../config/prisma';
import {
  createUser,
  createUserWithToken,
  resetDb,
  tokenFor,
  TEST_PASSWORD,
  validEventPayload,
} from './helpers';

beforeEach(resetDb);

describe('POST /api/auth/register', () => {
  const body = { name: 'Asha Rao', email: 'asha@example.com', password: 'Strong#Pass1' };

  it('registers a new user, returns a token and never exposes the password hash', async () => {
    const res = await request(app).post('/api/auth/register').send(body);
    expect(res.status).toBe(201);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user).toMatchObject({
      name: 'Asha Rao',
      email: 'asha@example.com',
      role: 'USER',
    });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|password"/i);
  });

  it('stores the password as a bcrypt hash, not plain text', async () => {
    await request(app).post('/api/auth/register').send(body);
    const stored = await prisma.user.findUniqueOrThrow({ where: { email: body.email } });
    expect(stored.passwordHash).not.toBe(body.password);
    expect(await bcrypt.compare(body.password, stored.passwordHash)).toBe(true);
  });

  it('ignores any attempt to self-assign the ADMIN role', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...body, role: 'ADMIN' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('USER');
  });

  it('normalises email to lower case and rejects duplicates (409)', async () => {
    await request(app).post('/api/auth/register').send(body);
    const dup = await request(app)
      .post('/api/auth/register')
      .send({ ...body, email: 'ASHA@Example.com' });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('EMAIL_TAKEN');
  });

  it.each([
    ['invalid email', { email: 'not-an-email' }],
    ['short password', { password: 'Ab1' }],
    ['password without a digit', { password: 'onlyletters' }],
    ['missing name', { name: '' }],
  ])('rejects %s with 400', async (_label, patch) => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...body, ...patch });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with valid credentials and returns a JWT with sub and role', async () => {
    const user = await createUser({ email: 'login@example.com' });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@example.com', password: TEST_PASSWORD });
    expect(res.status).toBe(200);
    const decoded = jwt.verify(
      res.body.data.token,
      process.env.JWT_SECRET as string,
    ) as jwt.JwtPayload;
    expect(decoded.sub).toBe(user.id);
    expect(decoded.role).toBe('USER');
  });

  it('rejects a wrong password with 401', async () => {
    await createUser({ email: 'login@example.com' });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@example.com', password: 'wrong-Password1' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('gives the same 401 for an unknown email (no user enumeration)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ghost@example.com', password: TEST_PASSWORD });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('validates the request body (400)', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'x' });
    expect(res.status).toBe(400);
  });
});

describe('JWT authentication & role-based authorization', () => {
  it('rejects requests with no token (401)', async () => {
    const res = await request(app).get('/api/bookings/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects a malformed token (401)', async () => {
    const res = await request(app).get('/api/bookings/me').set('Authorization', 'Bearer not.a.jwt');
    expect(res.status).toBe(401);
  });

  it('rejects a token signed with the wrong secret (401)', async () => {
    const user = await createUser();
    const forged = jwt.sign({ role: 'ADMIN' }, 'some-other-secret-some-other-secret', {
      subject: user.id,
    });
    const res = await request(app).get('/api/bookings/me').set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(401);
  });

  it('rejects an expired token (401)', async () => {
    const user = await createUser();
    const expired = tokenFor(user, { expiresIn: -10 });
    const res = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${expired}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_EXPIRED');
  });

  it('accepts a valid token', async () => {
    const { token } = await createUserWithToken();
    const res = await request(app).get('/api/bookings/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('forbids a normal USER from admin endpoints (403) but allows ADMIN', async () => {
    const user = await createUserWithToken('USER');
    const admin = await createUserWithToken('ADMIN');
    const forbidden = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${user.token}`)
      .send(validEventPayload());
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');

    const allowed = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${admin.token}`)
      .send(validEventPayload());
    expect(allowed.status).toBe(201);
  });
});
