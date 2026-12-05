import { and, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from '../schema.js';

export type Db = NodePgDatabase<typeof schema>;

export interface UserRow {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  role: string;
  clinicId: string | null;
  isActive: boolean;
}

/**
 * User data access. All queries are intentionally simple and scoped so they
 * can be mocked in tests and reused consistently across services.
 */
export const usersRepo = {
  async findByEmail(db: Db, email: string): Promise<UserRow | null> {
    const rows = await db
      .select()
      .from(schema.users)
      .where(and(eq(schema.users.email, email.toLowerCase())))
      .limit(1);
    return rows[0] ?? null;
  },

  async findById(db: Db, id: string): Promise<UserRow | null> {
    const rows = await db.select().from(schema.users).where(eq(schema.users.id, id)).limit(1);
    return rows[0] ?? null;
  },

  async create(
    db: Db,
    user: { email: string; passwordHash: string; fullName: string; role: string; clinicId?: string | null },
  ): Promise<UserRow | null> {
    const rows = await db
      .insert(schema.users)
      .values({
        email: user.email.toLowerCase(),
        passwordHash: user.passwordHash,
        fullName: user.fullName,
        role: user.role,
        clinicId: user.clinicId ?? null,
      })
      .returning();
    return rows[0] ?? null;
  },
};
