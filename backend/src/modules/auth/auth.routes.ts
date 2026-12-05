import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import type { Db } from '../../db/repos/users.repo.js';
import { authService } from './auth.service.js';
import { requireAuth } from '../../middleware/auth.js';
import { getDb } from '../../db/client.js';
import { verifyCsrf } from '../../middleware/csrf.js';

/**
 * Authentication routes.
 *
 * POST /auth/login  — email + password → session cookie + CSRF token
 * POST /auth/logout — destroys the session (CSRF-protected)
 * GET  /auth/me     — current user (requires session)
 */

// Brute-force protection on login: 10 attempts per 15 minutes per IP.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many login attempts. Try again later.' } },
});

export function createAuthRouter(): Router {
  const router = Router();

  router.post('/login', loginLimiter, async (req, res) => {
    const { email, password } = req.body ?? {};

    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Email and password are required.' },
      });
      return;
    }

    const db = getDb() as Db;
    try {
      const { user, csrfToken } = await authService.login(db, email, password);
      req.session.userId = user.id;
      req.session.csrfToken = csrfToken;

      res.json({ user, csrfToken });
    } catch (error) {
      if (
        error instanceof Error &&
        (error.name === 'InvalidCredentialsError' || error.name === 'AccountDisabledError')
      ) {
        const status = error.name === 'AccountDisabledError' ? 403 : 401;
        res.status(status).json({ error: { code: 'AUTH_FAILED', message: error.message } });
        return;
      }
      const message = error instanceof Error ? error.message : 'Login failed.';
      console.error('[clinicflow-backend] login error:', message);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error.' } });
    }
  });

  // CSRF protection for everything except the login endpoint (which issues
  // the CSRF token in its response).
  router.use(verifyCsrf);

  router.post('/logout', (req, res) => {
    req.session.destroy(() => {
      res.clearCookie('clinicflow.sid');
      res.json({ ok: true });
    });
  });

  router.get('/me', requireAuth, (req, res) => {
    res.json({ user: req.user, csrfToken: req.csrfToken });
  });

  return router;
}
