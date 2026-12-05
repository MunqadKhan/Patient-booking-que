import { hash, verify } from '@node-rs/argon2';

/**
 * Password hashing with Argon2id (OWASP-recommended).
 * Hashes are self-describing (`$argon2id$...`), so verification works for any
 * hash produced by this module.
 */
const ARGON2_OPTIONS = {
  memoryCost: 19456, // 19 MiB
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
};

export async function hashPassword(plain: string): Promise<string> {
  return hash(plain, ARGON2_OPTIONS);
}

export async function verifyPassword(plain: string, storedHash: string): Promise<boolean> {
  try {
    return await verify(storedHash, plain);
  } catch {
    // Malformed or unsupported hash — treat as a failed verification, never leak details.
    return false;
  }
}
