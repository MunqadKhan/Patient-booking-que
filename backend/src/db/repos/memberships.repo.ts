import { and, eq } from 'drizzle-orm';
import * as schema from '../schema.js';
import type { Db } from './users.repo.js';

export interface MembershipRow {
  id: string;
  clinicId: string;
  userId: string;
  role: string;
  isActive: boolean;
}

/**
 * Clinic membership data access. Membership is the source of truth for which
 * clinic a clinic user may access; tenant isolation checks depend on it.
 */
export const membershipsRepo = {
  async findActive(db: Db, userId: string, clinicId: string): Promise<MembershipRow | null> {
    const rows = await db
      .select()
      .from(schema.clinicMemberships)
      .where(
        and(
          eq(schema.clinicMemberships.userId, userId),
          eq(schema.clinicMemberships.clinicId, clinicId),
          eq(schema.clinicMemberships.isActive, true),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  },
};
