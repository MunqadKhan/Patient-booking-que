import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import pg from 'pg';
import { appConfig } from '../config/env.js';

/**
 * Seed runner.
 *
 * Applies the fictional demo seed data from drizzle/seed.sql to the database
 * pointed at by DATABASE_URL. Safe to re-run: the SQL uses ON CONFLICT DO NOTHING.
 *
 * Usage: npm run db:seed
 */
async function main(): Promise<void> {
  const sqlPath = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../../drizzle/seed.sql',
  );
  const sql = await readFile(sqlPath, 'utf8');

  const client = new pg.Client({
    connectionString: appConfig.databaseUrl,
    ssl: true,
    connectionTimeoutMillis: 10000,
  });

  try {
    await client.connect();
    await client.query(sql);
    console.log('[clinicflow-backend] seed applied successfully (fictional demo data).');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[clinicflow-backend] seed failed:', message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

await main();
