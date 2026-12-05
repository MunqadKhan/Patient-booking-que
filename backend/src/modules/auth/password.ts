import bcrypt from 'bcryptjs';

/**
 * Password hashing with bcrypt (OWASP-recommended).
 *
 * Uses `bcryptjs` — a pure-JavaScript implementation with no native
 * dependencies. This is deliberate: native modules (like @node-rs/argon2)
 * can fail to load inside Vercel serverless functions because the runtime
 * may not include the platform-specific `.node` binary in the bundle,
 * crashing the function at module-load time. bcryptjs works identically
 * across all environments.
 *
 * Hashes are self-describing (`$2b$...`), so verification works for any
 * hash produced by this module.
 */
const SALT_ROUNDS = 12;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export async function verifyPassword(plain: string, storedHash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(plain, storedHash);
  } catch {
    // Malformed or unsupported hash — treat as a failed verification, never leak details.
    return false;
  }
}
