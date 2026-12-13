import type { Prisma, PrismaClient } from '@prisma/client';

/** Repositories accept either the root client or a transaction client so services can compose them atomically. */
export type Db = PrismaClient | Prisma.TransactionClient;
