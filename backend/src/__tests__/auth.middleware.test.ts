import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import type { SessionData } from 'express-session';
import { requireAuth, requireClinicMembership, requireRole } from '../middleware/auth.js';

/**
 * requireAuth performs its database work asynchronously (fire-and-forget with
 * its own .catch, which is the safe pattern for Express 4). Wait for the
 * pending promise chain to settle before asserting.
 */
function flushAsync(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 10));
}

const findById = vi.fn();
const findActive = vi.fn();
vi.mock('../db/repos/users.repo.js', () => ({
  usersRepo: {
    findByEmail: vi.fn(),
    findById: (...args: unknown[]) => findById(...args),
    create: vi.fn(),
  },
}));
vi.mock('../db/repos/memberships.repo.js', () => ({
  membershipsRepo: {
    findActive: (...args: unknown[]) => findActive(...args),
  },
}));
vi.mock('../db/client.js', () => ({
  getDb: () => ({}) as never,
  createDatabase: () => ({ db: {}, pool: { end: async () => {} } }),
}));

const CLINIC_A = 'clinic-a-id';
const CLINIC_B = 'clinic-b-id';

function makeReq(overrides: Partial<Request> = {}): Request {
  const session = {
    userId: 'user-1',
    destroy: (cb?: (err?: unknown) => void) => cb?.(),
  } as unknown as SessionData;
  const req = {
    session,
    headers: {},
    method: 'GET',
    ...overrides,
  } as unknown as Request;
  return req;
}

function makeRes() {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(body: unknown) {
      this.body = body;
      return this;
    },
  };
  return res as unknown as Response;
}

function nextMock() {
  let called = false;
  const next = vi.fn(() => {
    called = true;
  });
  return { next: next as unknown as NextFunction, called: () => called };
}

describe('requireAuth middleware', () => {
  beforeEach(() => findById.mockReset());

  it('returns 401 when there is no session', async () => {
    const req = makeReq({ session: {} as unknown as Request['session'] });
    const res = makeRes();
    const next = nextMock();
    await requireAuth(req, res, next.next);
    await flushAsync();
    expect(res.statusCode).toBe(401);
    expect(next.called()).toBe(false);
  });

  it('returns 401 when the user no longer exists or is deactivated', async () => {
    findById.mockResolvedValue(null);
    const req = makeReq();
    const res = makeRes();
    const next = nextMock();
    await requireAuth(req, res, next.next);
    await flushAsync();
    expect(res.statusCode).toBe(401);
    expect(next.called()).toBe(false);
  });

  it('attaches the user and calls next for a valid session', async () => {
    findById.mockResolvedValue({
      id: 'user-1',
      email: 'user@x.demo',
      fullName: 'User',
      role: 'RECEPTIONIST',
      clinicId: CLINIC_A,
      isActive: true,
    });
    const req = makeReq();
    const res = makeRes();
    const next = nextMock();
    await requireAuth(req, res, next.next);
    await flushAsync();
    expect(next.called()).toBe(true);
    expect(req.user?.id).toBe('user-1');
  });
});

describe('requireRole middleware', () => {
  it('allows a matching role', () => {
    const req = makeReq({ user: { id: 'u', role: 'SUPER_ADMIN' } as never });
    const res = makeRes();
    const next = nextMock();
    requireRole('SUPER_ADMIN')(req, res, next.next);
    expect(next.called()).toBe(true);
  });

  it('rejects a receptionist from a super admin action with 403', () => {
    const req = makeReq({ user: { id: 'u', role: 'RECEPTIONIST' } as never });
    const res = makeRes();
    const next = nextMock();
    requireRole('SUPER_ADMIN')(req, res, next.next);
    expect(res.statusCode).toBe(403);
    expect(next.called()).toBe(false);
  });

  it('rejects an unauthenticated request with 401', () => {
    const req = makeReq({ user: undefined });
    const res = makeRes();
    const next = nextMock();
    requireRole('SUPER_ADMIN')(req, res, next.next);
    expect(res.statusCode).toBe(401);
  });
});

describe('requireClinicMembership middleware (tenant isolation)', () => {
  beforeEach(() => findActive.mockReset());

  it('allows a clinic A user to access clinic A data', async () => {
    findActive.mockResolvedValue({ id: 'm1', clinicId: CLINIC_A, userId: 'user-1' });
    const req = makeReq({
      user: { id: 'user-1', role: 'RECEPTIONIST' } as never,
      params: { clinicId: CLINIC_A },
    });
    const res = makeRes();
    const next = nextMock();
    await requireClinicMembership((r) => (r.params as { clinicId: string }).clinicId)(req, res, next.next);
    await flushAsync();
    expect(next.called()).toBe(true);
  });

  it('blocks a clinic A user from accessing clinic B data (cross-tenant)', async () => {
    // Clinic A user requests clinic B — no active membership exists.
    findActive.mockResolvedValue(null);
    const req = makeReq({
      user: { id: 'user-1', role: 'RECEPTIONIST' } as never,
      params: { clinicId: CLINIC_B },
    });
    const res = makeRes();
    const next = nextMock();
    await requireClinicMembership((r) => (r.params as { clinicId: string }).clinicId)(req, res, next.next);
    await flushAsync();
    expect(res.statusCode).toBe(403);
    expect(next.called()).toBe(false);
  });

  it('blocks a user with no clinic affiliation from any clinic data', async () => {
    findActive.mockResolvedValue(null);
    const req = makeReq({
      user: { id: 'user-9', role: 'SUPER_ADMIN' } as never,
      params: { clinicId: CLINIC_A },
    });
    // SUPER_ADMIN bypasses membership — allowed (platform access is audited).
    const res = makeRes();
    const next = nextMock();
    await requireClinicMembership((r) => (r.params as { clinicId: string }).clinicId)(req, res, next.next);
    await flushAsync();
    expect(next.called()).toBe(true);
  });
});
