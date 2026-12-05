import { randomBytes } from 'node:crypto';
import type { Db } from '../../db/repos/users.repo.js';
import { usersRepo } from '../../db/repos/users.repo.js';
import { verifyPassword } from './password.js';

export interface PublicUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  clinicId: string | null;
}

export interface LoginResult {
  user: PublicUser;
  csrfToken: string;
}

export class InvalidCredentialsError extends Error {
  constructor() {
    super('Invalid email or password.');
    this.name = 'InvalidCredentialsError';
  }
}

export class AccountDisabledError extends Error {
  constructor() {
    super('This account has been deactivated.');
    this.name = 'AccountDisabledError';
  }
}

function toPublicUser(user: {
  id: string;
  email: string;
  fullName: string;
  role: string;
  clinicId: string | null;
}): PublicUser {
  // Never expose password_hash or other internal fields to clients.
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    clinicId: user.clinicId,
  };
}

/**
 * Authentication logic. `db` is injected so tests can run without a live
 * database. On success a fresh CSRF token is generated per session.
 */
export const authService = {
  async login(db: Db, email: string, password: string): Promise<LoginResult> {
    const user = await usersRepo.findByEmail(db, email);

    // Verify against a dummy hash when the user does not exist so the response
    // time does not reveal whether the email is registered.
    const hashToCheck = user?.passwordHash ?? DUMMY_HASH;
    const passwordOk = await verifyPassword(password, hashToCheck);

    if (!user || !passwordOk) {
      throw new InvalidCredentialsError();
    }
    if (!user.isActive) {
      throw new AccountDisabledError();
    }

    return {
      user: toPublicUser(user),
      csrfToken: randomBytes(32).toString('hex'),
    };
  },

  async getCurrentUser(db: Db, userId: string): Promise<PublicUser | null> {
    const user = await usersRepo.findById(db, userId);
    if (!user || !user.isActive) return null;
    return toPublicUser(user);
  },
};

// A valid Argon2id hash of a random string, used only for timing-safe failures.
const DUMMY_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA$' +
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
