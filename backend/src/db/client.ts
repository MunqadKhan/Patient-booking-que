import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { appConfig } from '../config/env.js';
import * as schema from './schema.js';

/**
 * Database client factory.
 *
 * The connection pool is created from DATABASE_URL. In development the backend may
 * start before the database is reachable, so this factory is called lazily by
 * modules that need the database — never at module load time.
 */
export function createDatabase() {
  const pool = new pg.Pool({
    connectionString: appConfig.databaseUrl,
    // Supabase Postgres requires SSL for all external connections; without it
    // the pool is rejected and every query throws (surfaced as HTTP 500).
    ssl: true,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });

  const db = drizzle(pool, { schema });
  return { db, pool };
}

let sharedInstance: ReturnType<typeof createDatabase> | null = null;

/**
 * Returns the shared database client, creating it on first use. Tests can
 * replace this by mocking the module.
 */
export function getDb(): ReturnType<typeof createDatabase>['db'] {
  if (!sharedInstance) {
    sharedInstance = createDatabase();
  }
  return sharedInstance.db;
}
