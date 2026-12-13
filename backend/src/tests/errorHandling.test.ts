import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app';
import { prisma } from '../config/prisma';
import { errorHandler } from '../middleware/errorHandler';
import { createUserWithToken, resetDb } from './helpers';

function run(err: unknown) {
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response;
  errorHandler(err, {} as Request, res, vi.fn());
  return res as unknown as { status: ReturnType<typeof vi.fn>; json: ReturnType<typeof vi.fn> };
}
const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('boom', { code, clientVersion: 'test' });

describe('centralized error handler', () => {
  it.each([
    ['P2002', 409, 'DUPLICATE'],
    ['P2025', 404, 'NOT_FOUND'],
    ['P2003', 409, 'CONSTRAINT_VIOLATION'],
  ])('maps Prisma %s to HTTP %i', (code, status, appCode) => {
    const res = run(prismaError(code));
    expect(res.status).toHaveBeenCalledWith(status);
    expect(res.json.mock.calls[0][0].error.code).toBe(appCode);
  });

  it('hides internals of unexpected errors behind a generic 500', () => {
    const res = run(new Error('password=hunter2 connection string leaked'));
    expect(res.status).toHaveBeenCalledWith(500);
    const body = JSON.stringify(res.json.mock.calls[0][0]);
    expect(body).toContain('INTERNAL_ERROR');
    expect(body).not.toMatch(/hunter2|connection string/);
  });

  it('maps oversized payloads to 413', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@b.co', password: 'x'.repeat(200_000) });
    expect(res.status).toBe(413);
  });
});

describe('GET /api/auth/me', () => {
  beforeEach(resetDb);

  it('returns the current user without sensitive fields', async () => {
    const { user, token } = await createUserWithToken('ADMIN');
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: user.id, role: 'ADMIN' });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash/);
  });

  it('rejects a valid token whose account was deleted (401)', async () => {
    const { user, token } = await createUserWithToken();
    await prisma.user.delete({ where: { id: user.id } });
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
  });

  it('applies a demotion immediately (role comes from the DB, not the token)', async () => {
    const { user, token } = await createUserWithToken('ADMIN');
    await prisma.user.update({ where: { id: user.id }, data: { role: 'USER' } });
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(res.status).toBe(403);
  });
});
