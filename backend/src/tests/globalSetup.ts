import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { Client } from 'pg';
import { TEST_DATABASE_URL } from './testEnv';

/**
 * Rebuilds the schema of the TEST database from the committed Prisma migration SQL files
 * before the suite runs. Applying the same SQL that `prisma migrate deploy` applies keeps
 * the tests honest about the real schema (including CHECK constraints and indexes).
 */
export default async function setup(): Promise<void> {
  const client = new Client({ connectionString: TEST_DATABASE_URL });
  await client.connect();
  try {
    await client.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
    const migrationsDir = path.resolve(__dirname, '../../prisma/migrations');
    const folders = readdirSync(migrationsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();
    for (const folder of folders) {
      const sql = readFileSync(path.join(migrationsDir, folder, 'migration.sql'), 'utf8');
      await client.query(sql);
    }
  } finally {
    await client.end();
  }
}
