import { eq } from 'drizzle-orm';
import { hashPassword } from '../modules/auth/password.js';
import { createDatabase } from '../db/client.js';
import { usersRepo } from '../db/repos/users.repo.js';
import * as schema from '../db/schema.js';

/**
 * Secure local Super Admin bootstrap.
 *
 * Creates (or updates) the platform super admin from environment variables:
 *   BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_PASSWORD, BOOTSTRAP_ADMIN_NAME
 *
 * Usage: npm run bootstrap:admin
 * Refuses to run unless both email and password are provided explicitly.
 */
async function main(): Promise<void> {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL;
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const fullName = process.env.BOOTSTRAP_ADMIN_NAME ?? 'Platform Admin';

  if (!email || !password) {
    console.error(
      '[clinicflow-backend] BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD must be set.',
    );
    process.exitCode = 1;
    return;
  }

  const { db, pool } = createDatabase();
  try {
    const existing = await usersRepo.findByEmail(db, email);
    const passwordHash = await hashPassword(password);

    if (existing) {
      // Rotate the password and re-activate; keep the account, never duplicate.
      await db
        .update(schema.users)
        .set({ passwordHash, isActive: true })
        .where(eq(schema.users.id, existing.id));
      console.log(`[clinicflow-backend] super admin "${email}" password updated.`);
    } else {
      await usersRepo.create(db, {
        email,
        passwordHash,
        fullName,
        role: 'SUPER_ADMIN',
        clinicId: null,
      });
      console.log(`[clinicflow-backend] super admin "${email}" created.`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[clinicflow-backend] bootstrap failed:', message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

await main();
