import session from 'express-session';
import type { Store } from 'express-session';
import pg from 'pg';
import { appConfig } from '../../config/env.js';

/**
 * Session stores for server-managed sessions.
 *
 * `MemoryStore` is the default for local development. `PostgresSessionStore`
 * persists sessions in PostgreSQL and is used in deployment. Both implement the
 * same `Store` contract, so swapping them never touches business code.
 */

export class MemorySessionStore extends session.Store {
  private sessions = new Map<string, { data: string; expires: Date }>();

  override get(
    sid: string,
    callback: (err: unknown, session?: session.SessionData | null) => void,
  ): void {
    const entry = this.sessions.get(sid);
    if (!entry) return callback(null, null);
    if (entry.expires.getTime() < Date.now()) {
      this.sessions.delete(sid);
      return callback(null, null);
    }
    callback(null, JSON.parse(entry.data) as session.SessionData);
  }

  override set(sid: string, sess: session.SessionData, callback?: (err?: unknown) => void): void {
    const expires = new Date(sess.cookie.expires ?? Date.now() + 7 * 24 * 60 * 60 * 1000);
    this.sessions.set(sid, { data: JSON.stringify(sess), expires });
    callback?.();
  }

  override destroy(sid: string, callback?: (err?: unknown) => void): void {
    this.sessions.delete(sid);
    callback?.();
  }

  override touch(sid: string, sess: session.SessionData, callback?: () => void): void {
    this.set(sid, sess, () => callback?.());
  }
}

interface SessionRow {
  sid: string;
  data: string;
  expires: Date;
}

export class PostgresSessionStore extends session.Store {
  constructor(private readonly pool: pg.Pool) {
    super();
  }

  override get(
    sid: string,
    callback: (err: unknown, session?: session.SessionData | null) => void,
  ): void {
    this.pool
      .query<SessionRow>('SELECT sid, data, expires FROM sessions WHERE sid = $1', [sid])
      .then((result) => {
        const row = result.rows[0];
        if (!row || row.expires.getTime() < Date.now()) {
          return callback(null, null);
        }
        callback(null, JSON.parse(row.data) as session.SessionData);
      })
      .catch(callback);
  }

  override set(sid: string, sess: session.SessionData, callback?: (err?: unknown) => void): void {
    const expires = new Date(sess.cookie.expires ?? Date.now() + 7 * 24 * 60 * 60 * 1000);
    this.pool
      .query(
        `INSERT INTO sessions (sid, data, expires) VALUES ($1, $2, $3)
         ON CONFLICT (sid) DO UPDATE SET data = EXCLUDED.data, expires = EXCLUDED.expires`,
        [sid, JSON.stringify(sess), expires],
      )
      .then(() => callback?.())
      .catch(callback);
  }

  override destroy(sid: string, callback?: (err?: unknown) => void): void {
    this.pool
      .query('DELETE FROM sessions WHERE sid = $1', [sid])
      .then(() => callback?.())
      .catch(callback);
  }

  override touch(sid: string, sess: session.SessionData, callback?: () => void): void {
    const expires = new Date(sess.cookie.expires ?? Date.now() + 7 * 24 * 60 * 60 * 1000);
    this.pool
      .query('UPDATE sessions SET expires = $1 WHERE sid = $2', [expires, sid])
      .then(() => callback?.())
      .catch(callback);
  }
}

export function createSessionStore(): Store {
  // Production uses PostgresSessionStore; local dev defaults to memory so the
  // server runs without a database connection.
  if (process.env.SESSION_STORE === 'postgres') {
    return new PostgresSessionStore(
      new pg.Pool({ connectionString: appConfig.databaseUrl, ssl: true }),
    );
  }
  return new MemorySessionStore();
}
