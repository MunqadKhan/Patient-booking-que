import { describe, expect, it, vi, beforeEach } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../app.js';
import { hashPassword } from '../modules/auth/password.js';

const findByEmail = vi.fn();
const findById = vi.fn();
vi.mock('../db/repos/users.repo.js', () => ({
  usersRepo: {
    findByEmail: (...args: unknown[]) => findByEmail(...args),
    findById: (...args: unknown[]) => findById(...args),
  },
}));

// The routes call getDb() — provide a fake so no real database is touched.
vi.mock('../db/client.js', () => ({
  getDb: () => ({}) as never,
  createDatabase: () => ({ db: {}, pool: { end: async () => {} } }),
}));

function userFixture() {
  return {
    id: 'user-1',
    email: 'reception1@clinicflow.demo',
    passwordHash: '',
    fullName: 'Sana Malik',
    role: 'RECEPTIONIST',
    clinicId: '33333333-3333-3333-3333-333333333333',
    isActive: true,
  };
}

describe('auth routes', () => {
  beforeEach(() => {
    findByEmail.mockReset();
    findById.mockReset();
    findByEmail.mockImplementation(async () => userFixture());
    findById.mockImplementation(async () => userFixture());
  });

  it('GET /api/v1/auth/me without a session returns 401', async () => {
    const app: Express = await createApp();
    const response = await request(app).get('/api/v1/auth/me').expect(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('POST /api/v1/auth/login with valid credentials returns user + CSRF token and sets a session cookie', async () => {
    const app: Express = await createApp();
    const hash = await hashPassword('Demo@123456');
    findByEmail.mockImplementation(async () => ({ ...userFixture(), passwordHash: hash }));

    const agent = request.agent(app);
    const response = await agent
      .post('/api/v1/auth/login')
      .send({ email: 'reception1@clinicflow.demo', password: 'Demo@123456' })
      .expect(200);

    expect(response.body.user.email).toBe('reception1@clinicflow.demo');
    expect(response.body.user).not.toHaveProperty('passwordHash');
    expect(response.body.csrfToken).toMatch(/^[0-9a-f]{64}$/);
    expect(response.headers['set-cookie']).toBeDefined();

    // Session works on subsequent requests.
    const me = await agent.get('/api/v1/auth/me').expect(200);
    expect(me.body.user.role).toBe('RECEPTIONIST');
  });

  it('POST /api/v1/auth/login with a wrong password returns 401', async () => {
    const app: Express = await createApp();
    const hash = await hashPassword('Demo@123456');
    findByEmail.mockImplementation(async () => ({ ...userFixture(), passwordHash: hash }));

    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'reception1@clinicflow.demo', password: 'wrong-password' })
      .expect(401);
    expect(response.body.error.code).toBe('AUTH_FAILED');
  });

  it('POST /api/v1/auth/login with missing fields returns 400', async () => {
    const app: Express = await createApp();
    await request(app).post('/api/v1/auth/login').send({ email: '' }).expect(400);
  });

  it('POST /api/v1/auth/logout without a CSRF token is rejected', async () => {
    const app: Express = await createApp();
    const hash = await hashPassword('Demo@123456');
    findByEmail.mockImplementation(async () => ({ ...userFixture(), passwordHash: hash }));

    const agent = request.agent(app);
    await agent
      .post('/api/v1/auth/login')
      .send({ email: 'reception1@clinicflow.demo', password: 'Demo@123456' })
      .expect(200);

    const response = await agent.post('/api/v1/auth/logout').expect(403);
    expect(response.body.error.code).toBe('CSRF_INVALID');
  });

  it('POST /api/v1/auth/logout with the CSRF token succeeds and destroys the session', async () => {
    const app: Express = await createApp();
    const hash = await hashPassword('Demo@123456');
    findByEmail.mockImplementation(async () => ({ ...userFixture(), passwordHash: hash }));

    const agent = request.agent(app);
    const login = await agent
      .post('/api/v1/auth/login')
      .send({ email: 'reception1@clinicflow.demo', password: 'Demo@123456' })
      .expect(200);

    await agent
      .post('/api/v1/auth/logout')
      .set('x-csrf-token', login.body.csrfToken)
      .expect(200);

    // Session is gone.
    await agent.get('/api/v1/auth/me').expect(401);
  });
});
