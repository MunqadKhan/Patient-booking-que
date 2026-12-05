import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import session from 'express-session';
import { appConfig } from './config/env.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createSessionStore } from './modules/auth/session-store.js';
import { verifyCsrf } from './middleware/csrf.js';

/**
 * Builds the Express application. Kept separate from server.ts so tests can
 * mount the app on an ephemeral port without binding a fixed one.
 */
export function createApp(): Express {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    cors({
      origin: [appConfig.frontendUrl],
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'x-csrf-token'],
      credentials: true,
    }),
  );
  app.use(express.json());

  // Server-managed sessions. The cookie is httpOnly; the CSRF token is issued
  // in the login response and must be sent back in the x-csrf-token header.
  app.use(
    session({
      name: 'clinicflow.sid',
      secret: appConfig.sessionSecret,
      store: createSessionStore(),
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: appConfig.nodeEnv === 'production',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      },
    }),
  );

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

  // Versioned API: auth first, then CSRF protection for all state-changing
  // requests, then feature routers as they are added.
  app.use('/api/v1/auth', createAuthRouter());
  app.use('/api/v1', verifyCsrf);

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

// Vercel "node" framework entrypoint: export a lazy Express app so the
// framework recognizes and invokes it (it expects a default export that is a
// function with .handle/.listen). The real app (createApp) is built on the
// FIRST request inside a try/catch — if it throws, the error is returned as
// JSON instead of crashing the function at module load (which produced
// FUNCTION_INVOCATION_FAILED when createApp() ran at module-load time).
const lazyApp = express();
let _realApp: Express | null = null;

lazyApp.use((req: Request, res: Response, next: NextFunction) => {
  if (!_realApp) {
    try {
      _realApp = createApp();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'createApp() failed.';
      console.error('[clinicflow-backend] createApp() failed:', message);
      res.status(500).json({ error: { code: 'INIT_ERROR', message } });
      return;
    }
  }
  _realApp(req, res, next);
});

export default lazyApp;
