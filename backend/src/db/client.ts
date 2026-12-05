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
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });

  const db = drizzle(pool, { schema });
  return { db, pool };
}
