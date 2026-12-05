import { describe, expect, it, vi, beforeEach } from 'vitest';
import { authService } from '../modules/auth/auth.service.js';
import { hashPassword } from '../modules/auth/password.js';

// Mock the user repository so the service can be tested without a database.
const findByEmail = vi.fn();
const findById = vi.fn();
vi.mock('../db/repos/users.repo.js', () => ({
  usersRepo: {
    findByEmail: (...args: unknown[]) => findByEmail(...args),
    findById: (...args: unknown[]) => findById(...args),
  },
}));

const fakeDb = {} as never;

function userFixture(overrides: Partial<{
  id: string; email: string; passwordHash: string; fullName: string;
  role: string; clinicId: string | null; isActive: boolean;
}> = {}) {
  return {
    id: 'user-1',
    email: 'test@clinicflow.demo',
    passwordHash: '',
    fullName: 'Test User',
    role: 'RECEPTIONIST',
    clinicId: 'clinic-1',
    isActive: true,
    ...overrides,
  };
}

describe('authService.login', () => {
  beforeEach(() => {
    findByEmail.mockReset();
    findById.mockReset();
  });

  it('logs in successfully and returns public fields + a CSRF token', async () => {
    const hash = await hashPassword('Secret123!');
    findByEmail.mockResolvedValue(userFixture({ passwordHash: hash }));

    const result = await authService.login(fakeDb, 'test@clinicflow.demo', 'Secret123!');

    expect(result.user).toEqual({
      id: 'user-1',
      email: 'test@clinicflow.demo',
      fullName: 'Test User',
      role: 'RECEPTIONIST',
      clinicId: 'clinic-1',
    });
    // Never expose the password hash.
    expect(result.user).not.toHaveProperty('passwordHash');
    expect(result.csrfToken).toMatch(/^[0-9a-f]{64}$/);
  });

  it('fails with InvalidCredentialsError on a wrong password', async () => {
    const hash = await hashPassword('Secret123!');
    findByEmail.mockResolvedValue(userFixture({ passwordHash: hash }));

    await expect(authService.login(fakeDb, 'test@clinicflow.demo', 'nope')).rejects.toThrow(
      'Invalid email or password.',
    );
  });

  it('fails with InvalidCredentialsError for an unknown email', async () => {
    findByEmail.mockResolvedValue(null);

    await expect(authService.login(fakeDb, 'ghost@clinicflow.demo', 'anything')).rejects.toThrow(
      'Invalid email or password.',
    );
  });

  it('fails with AccountDisabledError for a deactivated account', async () => {
    const hash = await hashPassword('Secret123!');
    findByEmail.mockResolvedValue(userFixture({ passwordHash: hash, isActive: false }));

    await expect(authService.login(fakeDb, 'test@clinicflow.demo', 'Secret123!')).rejects.toThrow(
      'This account has been deactivated.',
    );
  });
});

describe('authService.getCurrentUser', () => {
  it('returns the public user when active', async () => {
    findById.mockResolvedValue(userFixture({ passwordHash: 'x' }));
    const user = await authService.getCurrentUser(fakeDb, 'user-1');
    expect(user?.email).toBe('test@clinicflow.demo');
    expect(user).not.toHaveProperty('passwordHash');
  });

  it('returns null for a deactivated or missing user', async () => {
    findById.mockResolvedValue(null);
    expect(await authService.getCurrentUser(fakeDb, 'user-1')).toBeNull();

    findById.mockResolvedValue(userFixture({ isActive: false }));
    expect(await authService.getCurrentUser(fakeDb, 'user-1')).toBeNull();
  });
});
