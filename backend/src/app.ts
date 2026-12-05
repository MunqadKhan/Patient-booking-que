import type { Express, NextFunction, Request, Response } from 'express';

/**
 * Builds the Express application. Kept separate from bootstrap.ts so tests can
 * mount the app on an ephemeral port without binding a fixed one.
 *
 * NOTE: this factory is intentionally resilient — it must never throw. Vercel's
 * `node` framework evaluates the entry module when the function loads; a throw
 * at module-load or first-request time crashes the whole function before any
 * error handler can run, producing a generic 500 FUNCTION_INVOCATION_FAILED.
 * Any failure here is instead surfaced as a JSON error response.
 */
export async function createApp(): Promise<Express> {
  const { appConfig } = await import('./config/env.js');

  const express = (await import('express')).default;
  const cors = (await import('cors')).default;
  const session = (await import('express-session')).default;
  const { createAuthRouter } = await import('./modules/auth/auth.routes.js');
  const { createSessionStore } = await import('./modules/auth/session-store.js');
  const { createClinicsRouter } = await import('./modules/clinics/clinics.routes.js');
  const { verifyCsrf } = await import('./middleware/csrf.js');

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

  // Versioned API: auth first, then clinic management, then CSRF protection
  // for all state-changing requests, then feature routers as they are added.
  app.use('/api/v1/auth', createAuthRouter());
  app.use('/api/v1/clinics', createClinicsRouter());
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

/**
 * Diagnostic error payload: reports the real failure reason as JSON so the
 * function never dies with Vercel's opaque FUNCTION_INVOCATION_FAILED page.
 */
function errorResponse(res: Response, code: string, message: string, detail?: unknown): void {
  console.error(`[clinicflow-backend] ${code}:`, message, detail ?? '');
  res.status(500).json({ error: { code, message } });
}

// Vercel `node` framework entrypoint. The launcher requires the default export
// to be a function or an HTTP server. We export a plain request handler that
// builds the real Express app lazily on the first request, inside a try/catch,
// so a load-time failure is reported as JSON instead of crashing the function.
let _realApp: Express | null = null;
let _initError: { code: string; message: string } | null = null;

export default function handler(req: Request, res: Response, next: NextFunction): void {
  if (_realApp) {
    _realApp(req, res, next);
    return;
  }

  if (_initError) {
    errorResponse(res, _initError.code, _initError.message);
    return;
  }

  createApp()
    .then((app) => {
      _realApp = app;
      app(req, res, next);
    })
    .catch((err: unknown) => {
      _initError = {
        code: 'INIT_ERROR',
        message: err instanceof Error ? err.message : 'Application initialization failed.',
      };
      errorResponse(res, _initError.code, _initError.message, err);
    });
}
