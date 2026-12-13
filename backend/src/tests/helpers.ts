import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { prisma } from '../config/prisma';

export const TEST_PASSWORD = 'Passw0rd!test';

export const HOUR = 60 * 60 * 1000;
export const DAY = 24 * HOUR;
export const inFuture = (ms = 7 * DAY) => new Date(Date.now() + ms);
export const inPast = (ms = 7 * DAY) => new Date(Date.now() - ms);

/** Wipes all rows between tests (CASCADE handles FKs). */
export async function resetDb(): Promise<void> {
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "Booking", "Event", "User" CASCADE');
}

export async function createUser(
  overrides: { role?: 'USER' | 'ADMIN'; email?: string; name?: string } = {},
) {
  const user = await prisma.user.create({
    data: {
      name: overrides.name ?? 'Test User',
      email: overrides.email ?? `user-${randomUUID()}@example.com`,
      passwordHash: await bcrypt.hash(TEST_PASSWORD, 4),
      role: overrides.role ?? 'USER',
    },
  });
  return user;
}

/** Signs a token exactly like the app does (same secret/claims) so tests can skip the login round-trip. */
export function tokenFor(
  user: { id: string; role: string },
  options: jwt.SignOptions = {},
): string {
  return jwt.sign({ role: user.role }, process.env.JWT_SECRET as string, {
    subject: user.id,
    expiresIn: '1h',
    ...options,
  });
}

export async function createUserWithToken(role: 'USER' | 'ADMIN' = 'USER') {
  const user = await createUser({ role });
  return { user, token: tokenFor(user) };
}

export async function createEvent(
  overrides: Partial<{
    code: string;
    name: string;
    venue: string;
    category: string;
    description: string;
    startsAt: Date;
    ticketPrice: number | string;
    seatsAvailable: number;
  }> = {},
) {
  return prisma.event.create({
    data: {
      code: overrides.code ?? `EVT-${randomUUID().slice(0, 8)}`,
      name: overrides.name ?? 'Sample Event',
      description: overrides.description ?? 'A sample event',
      venue: overrides.venue ?? 'Sample Arena',
      category: overrides.category ?? 'concert',
      startsAt: overrides.startsAt ?? inFuture(),
      ticketPrice: overrides.ticketPrice ?? 50,
      seatsAvailable: overrides.seatsAvailable ?? 100,
    },
  });
}

export const validEventPayload = (overrides: Record<string, unknown> = {}) => ({
  code: `CODE-${randomUUID().slice(0, 8)}`,
  name: 'Rock Night',
  description: 'Live rock bands',
  venue: 'City Arena',
  category: 'concert',
  startsAt: inFuture().toISOString(),
  ticketPrice: 49.99,
  seatsAvailable: 120,
  ...overrides,
});
