import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../modules/auth/password.js';

describe('password hashing (Argon2id)', () => {
  it('hashes and verifies a correct password', async () => {
    const hash = await hashPassword('Str0ng!Passw0rd');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword('Str0ng!Passw0rd', hash)).toBe(true);
  });

  it('rejects an incorrect password', async () => {
    const hash = await hashPassword('Str0ng!Passw0rd');
    expect(await verifyPassword('wrong-password', hash)).toBe(false);
  });

  it('returns false for a malformed hash instead of throwing', async () => {
    expect(await verifyPassword('anything', 'not-a-valid-hash')).toBe(false);
  });

  it('produces different hashes for the same password (random salt)', async () => {
    const a = await hashPassword('SamePass123!');
    const b = await hashPassword('SamePass123!');
    expect(a).not.toBe(b);
    expect(await verifyPassword('SamePass123!', a)).toBe(true);
    expect(await verifyPassword('SamePass123!', b)).toBe(true);
  });
});
