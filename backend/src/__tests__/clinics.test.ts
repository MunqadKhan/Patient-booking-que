import { describe, expect, it, vi, beforeEach } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../app.js';
import { hashPassword } from '../modules/auth/password.js';

// Mock the database layer so clinic tests run without a live PostgreSQL.
const findByEmail = vi.fn();
const findById = vi.fn();
vi.mock('../db/repos/users.repo.js', () => ({
  usersRepo: {
    findByEmail: (...args: unknown[]) => findByEmail(...args),
    findById: (...args: unknown[]) => findById(...args),
  },
}));

// A fake Drizzle-ish db that the clinics repo operates against. We stub the
// clinicsRepo methods directly through the mocked client so we can control the
// returned rows without a real database.
const clinicsRepo = {
  list: vi.fn(),
  search: vi.fn(),
  findBySlug: vi.fn(),
  findById: vi.fn(),
  findRawById: vi.fn(),
  findRawBySlug: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  setStatus: vi.fn(),
  uniqueSlug: vi.fn(),
};

vi.mock('../db/repos/clinics.repo.js', () => ({
  clinicsRepo,
  slugify: (s: string) => s.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-'),
  workingDaysLabel: () => 'Mon, Tue',
}));

const membershipsRepo = { findActive: vi.fn() };
vi.mock('../db/repos/memberships.repo.js', () => ({ membershipsRepo }));

vi.mock('../db/client.js', () => ({
  getDb: () => ({}) as never,
  createDatabase: () => ({ db: {}, pool: { end: async () => {} } }),
}));

function clinicFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: 'clinic-1',
    name: 'Care Plus Clinic',
    slug: 'care-plus-clinic',
    description: 'A demo clinic',
    address: '12 Main St',
    contactNumber: '+92-300-0000000',
    timezone: 'Asia/Karachi',
    status: 'PENDING',
    bookingEnabled: true,
    workingDays: [1, 2, 3, 4, 5],
    openingTime: '09:00:00',
    closingTime: '17:00:00',
    createdAt: '2026-12-05T00:00:00.000Z',
    ...overrides,
  };
}

function userFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: 'user-1',
    email: 'admin@clinicflow.demo',
    passwordHash: '',
    fullName: 'Admin User',
    role: 'SUPER_ADMIN',
    clinicId: null,
    isActive: true,
    ...overrides,
  };
}

async function makeApp(): Promise<Express> {
  return createApp();
}

/** Log in a user through the real login route so a session + CSRF token exist. */
async function loginAs(app: Express, role: 'SUPER_ADMIN' | 'CLINIC_OWNER' | 'RECEPTIONIST') {
  findByEmail.mockReset();
  const hash = await hashPassword('Demo@123456');
  findByEmail.mockImplementation(async () => userFixture({ role, passwordHash: hash }));
  findById.mockImplementation(async () => userFixture({ role }));
  const agent = request.agent(app);
  const res = await agent.post('/api/v1/auth/login').send({ email: 'admin@clinicflow.demo', password: 'Demo@123456' }).expect(200);
  return { agent, csrfToken: res.body.csrfToken };
}

describe('clinics API', () => {
  let app: Express;

  beforeEach(async () => {
    app = await makeApp();
    clinicsRepo.list.mockReset();
    clinicsRepo.search.mockReset();
    clinicsRepo.findById.mockReset();
    clinicsRepo.findRawById.mockReset();
    clinicsRepo.findBySlug.mockReset();
    clinicsRepo.create.mockReset();
    clinicsRepo.update.mockReset();
    clinicsRepo.setStatus.mockReset();
    clinicsRepo.uniqueSlug.mockReset();
    membershipsRepo.findActive.mockReset();
  });

  it('GET /api/v1/clinics returns a list scoped to the caller', async () => {
    const { agent } = await loginAs(app, 'SUPER_ADMIN');
    clinicsRepo.list.mockResolvedValue([clinicFixture()]);

    const res = await agent.get('/api/v1/clinics').expect(200);
    expect(res.body.clinics).toHaveLength(1);
    expect(res.body.clinics[0].name).toBe('Care Plus Clinic');
  });

  it('GET /api/v1/clinics requires authentication (401 when logged out)', async () => {
    await request(app).get('/api/v1/clinics').expect(401);
  });

  it('POST /api/v1/clinics is restricted to SUPER_ADMIN (403 for others)', async () => {
    const { agent, csrfToken } = await loginAs(app, 'RECEPTIONIST');
    await agent.post('/api/v1/clinics').set('x-csrf-token', csrfToken).send({ name: 'New Clinic' }).expect(403);
  });

  it('POST /api/v1/clinics creates a clinic with a unique slug for SUPER_ADMIN', async () => {
    const { agent, csrfToken } = await loginAs(app, 'SUPER_ADMIN');
    clinicsRepo.uniqueSlug.mockResolvedValue('new-clinic');
    clinicsRepo.create.mockResolvedValue(clinicFixture({ name: 'New Clinic', slug: 'new-clinic' }));

    const res = await agent
      .post('/api/v1/clinics')
      .set('x-csrf-token', csrfToken)
      .send({ name: 'New Clinic' })
      .expect(201);
    expect(res.body.clinic.slug).toBe('new-clinic');
  });

  it('POST /api/v1/clinics rejects an empty name (400)', async () => {
    const { agent, csrfToken } = await loginAs(app, 'SUPER_ADMIN');
    await agent.post('/api/v1/clinics').set('x-csrf-token', csrfToken).send({ name: '' }).expect(400);
  });

  it('GET /api/v1/clinics/:id enforces tenant isolation (403 without membership)', async () => {
    const { agent } = await loginAs(app, 'CLINIC_OWNER');
    clinicsRepo.findById.mockResolvedValue(clinicFixture());
    membershipsRepo.findActive.mockResolvedValue(null); // not a member

    await agent.get('/api/v1/clinics/clinic-1').expect(403);
  });

  it('GET /api/v1/clinics/:id returns the clinic for a member', async () => {
    const { agent } = await loginAs(app, 'CLINIC_OWNER');
    clinicsRepo.findById.mockResolvedValue(clinicFixture());
    membershipsRepo.findActive.mockResolvedValue({ clinicId: 'clinic-1', role: 'CLINIC_OWNER' });

    const res = await agent.get('/api/v1/clinics/clinic-1').expect(200);
    expect(res.body.clinic.id).toBe('clinic-1');
  });

  it('GET /api/v1/clinics/:id returns 404 when the clinic does not exist', async () => {
    const { agent } = await loginAs(app, 'SUPER_ADMIN');
    clinicsRepo.findById.mockResolvedValue(null);
    await agent.get('/api/v1/clinics/missing').expect(404);
  });

  it('PATCH /api/v1/clinics/:id/status changes status for the owner', async () => {
    const { agent, csrfToken } = await loginAs(app, 'CLINIC_OWNER');
    clinicsRepo.findRawById.mockResolvedValue({ ...clinicFixture(), ownerId: 'user-1' });
    clinicsRepo.setStatus.mockResolvedValue(clinicFixture({ status: 'ACTIVE' }));

    const res = await agent
      .patch('/api/v1/clinics/clinic-1/status')
      .set('x-csrf-token', csrfToken)
      .send({ status: 'ACTIVE' })
      .expect(200);
    expect(res.body.clinic.status).toBe('ACTIVE');
  });

  it('PATCH /api/v1/clinics/:id/status rejects an invalid status (400)', async () => {
    const { agent, csrfToken } = await loginAs(app, 'SUPER_ADMIN');
    clinicsRepo.findRawById.mockResolvedValue(clinicFixture());
    await agent
      .patch('/api/v1/clinics/clinic-1/status')
      .set('x-csrf-token', csrfToken)
      .send({ status: 'NOT_A_STATUS' })
      .expect(400);
  });

  it('GET /api/v1/clinics/slug/:slug resolves a public clinic page', async () => {
    const { agent } = await loginAs(app, 'RECEPTIONIST');
    clinicsRepo.findBySlug.mockResolvedValue(clinicFixture({ slug: 'care-plus-clinic' }));

    const res = await agent.get('/api/v1/clinics/slug/care-plus-clinic').expect(200);
    expect(res.body.clinic.slug).toBe('care-plus-clinic');
  });
});
