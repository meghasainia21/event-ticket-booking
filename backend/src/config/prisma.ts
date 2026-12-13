import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { env } from './env';

/**
 * Prisma runs with the Rust-free "client" engine and the node-postgres driver adapter.
 * The `?schema=` URL parameter is a Prisma convention, so it is translated to the adapter option.
 */
function createClient(): PrismaClient {
  const url = new URL(env.DATABASE_URL);
  const schema = url.searchParams.get('schema') ?? undefined;
  url.searchParams.delete('schema');
  const adapter = new PrismaPg(
    { connectionString: url.toString() },
    schema ? { schema } : undefined,
  );
  return new PrismaClient({ adapter });
}

export const prisma = createClient();
