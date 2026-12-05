import express, { type Express } from 'express';
import cors from 'cors';
import { appConfig } from './config/env.js';

/**
 * Builds the Express application. Kept separate from server.ts so tests can
 * mount the app on an ephemeral port without binding a fixed one.
 */
export function createApp(): Express {
  const app = express();

  app.use(
    cors({
      origin: [appConfig.frontendUrl],
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );
  app.use(express.json());

  app.get('/api/v1/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'clinicflow-backend',
      timestamp: new Date().toISOString(),
    });
  });

  // Health alias without the version prefix, for quick infrastructure checks.
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  return app;
}
