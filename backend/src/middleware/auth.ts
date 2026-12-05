import type { NextFunction, Request, Response } from 'express';
import type { Db } from '../db/repos/users.repo.js';
import { authService, type PublicUser } from '../modules/auth/auth.service.js';
import { getDb } from '../db/client.js';
import { membershipsRepo } from '../db/repos/memberships.repo.js';

/**
 * Extends Express Request with the authenticated user. Sessions store only the
 * user id; the user row is always re-read from the database so deactivations
 * and role changes take effect immediately.
 */
declare module 'express-serve-static-core' {
  interface Request {
    user?: PublicUser;
    csrfToken?: string;
  }
}

/**
 * Requires a valid session. Loads the user fresh from the database on every
 * request — never trusts client-supplied identity.
 */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const userId = req.session?.userId;
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Authentication required.' } });
    return;
  }

  const db = getDb() as Db;
  authService
    .getCurrentUser(db, userId)
    .then((user) => {
      if (!user) {
        req.session.destroy(() => {
          res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Session is no longer valid.' } });
        });
        return;
      }
      req.user = user;
      req.csrfToken = req.session.csrfToken;
      next();
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : 'Authentication failed.';
      console.error('[clinicflow-backend] requireAuth error:', message);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error.' } });
    });
}

/** Requires the authenticated user's role to be in the allowed set. */
export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Authentication required.' } });
      return;
    }
    if (!roles.includes(user.role)) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient permissions.' } });
      return;
    }
    next();
  };
}

/**
 * Requires an active clinic membership for the requested clinic. Super Admins
 * pass (platform-level access is audited separately). Every check is done
 * server-side against the database — never trust a client-supplied clinic id.
 */
export function requireClinicMembership(clinicIdFromParams: (req: Request) => string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Authentication required.' } });
      return;
    }
    if (user.role === 'SUPER_ADMIN') {
      next();
      return;
    }

    const clinicId = clinicIdFromParams(req);
    const db = getDb() as Db;
    const membership = await membershipsRepo.findActive(db, user.id, clinicId);
    if (!membership) {
      res.status(403).json({
        error: { code: 'FORBIDDEN', message: 'You do not have access to this clinic.' },
      });
      return;
    }
    next();
  };
}
