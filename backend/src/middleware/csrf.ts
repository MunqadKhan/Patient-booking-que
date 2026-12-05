import type { NextFunction, Request, Response } from 'express';

/**
 * CSRF protection for cookie-based sessions.
 *
 * State-changing requests must send the per-session CSRF token in the
 * `x-csrf-token` header, matching the token stored in the session. Tokens are
 * issued at login and rotated on every successful authentication action.
 */
export function verifyCsrf(req: Request, res: Response, next: NextFunction): void {
  const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
  if (safeMethods.has(req.method)) {
    next();
    return;
  }

  const headerToken = req.get('x-csrf-token');
  const sessionToken = req.session?.csrfToken;

  if (!headerToken || !sessionToken || headerToken !== sessionToken) {
    res.status(403).json({
      error: { code: 'CSRF_INVALID', message: 'Invalid or missing CSRF token.' },
    });
    return;
  }
  next();
}
