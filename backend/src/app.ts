import express, { type Express, type NextFunction, type Request, type Response } from 'express';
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

  // JSON 404 for any unmatched API route (never leak HTML or stack traces).
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found.' } });
  });

  // Central JSON error handler — safe, non-leaking messages only.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Internal server error.';
    console.error('[clinicflow-backend] request error:', message);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error.' } });
  });

  return app;
}
