import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../app.js';

let app: Express;

beforeAll(async () => {
  app = await createApp();
});

describe('health endpoints', () => {
  it('GET /api/v1/health returns 200 with status ok', async () => {
    const response = await request(app).get('/api/v1/health').expect(200);

    expect(response.body).toMatchObject({
      status: 'ok',
      service: 'clinicflow-backend',
    });
    expect(typeof response.body.timestamp).toBe('string');
  });

  it('GET /health returns 200 with status ok', async () => {
    const response = await request(app).get('/health').expect(200);

    expect(response.body).toMatchObject({ status: 'ok' });
  });

  it('returns a JSON body, not HTML, on unknown routes', async () => {
    const response = await request(app).get('/api/v1/nonexistent').expect(404);
    expect(response.headers['content-type']).toContain('application/json');
  });
});
