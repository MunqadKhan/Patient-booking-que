import { Router } from 'express';
import { clinicsService, ClinicNotFoundError, ClinicForbiddenError, ClinicValidationError } from './clinics.service.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { getDb } from '../../db/client.js';

/**
 * Clinic management API.
 *
 * GET  /clinics                — list clinics the caller can access (Super Admin: all)
 * GET  /clinics/search         — search clinics by name (Super Admin)
 * GET  /clinics/:id            — clinic detail (tenant-scoped)
 * GET  /clinics/slug/:slug     — public clinic page by slug
 * POST /clinics                — create a clinic (Super Admin)
 * PATCH /clinics/:id           — update clinic profile/hours (owner or Super Admin)
 * PATCH /clinics/:id/status    — change status (owner or Super Admin)
 */
export function createClinicsRouter(): Router {
  const router = Router();

  router.use(requireAuth);

  router.get('/', async (req, res, next) => {
    try {
      const db = getDb();
      const clinics = await clinicsService.list(db, {
        userId: req.user!.id,
        isSuperAdmin: req.user!.role === 'SUPER_ADMIN',
        query: typeof req.query.q === 'string' ? req.query.q : undefined,
      });
      res.json({ clinics });
    } catch (err) {
      next(err);
    }
  });

  router.get('/search', requireRole('SUPER_ADMIN'), async (req, res, next) => {
    try {
      const db = getDb();
      const query = typeof req.query.q === 'string' ? req.query.q : '';
      const clinics = await clinicsService.list(db, {
        userId: req.user!.id,
        isSuperAdmin: true,
        query,
      });
      res.json({ clinics });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', requireRole('SUPER_ADMIN'), async (req, res, next) => {
    try {
      const db = getDb();
      const clinic = await clinicsService.create(db, req.body ?? {}, req.user!.id);
      res.status(201).json({ clinic });
    } catch (err) {
      next(err);
    }
  });

  router.get('/slug/:slug', async (req, res, next) => {
    try {
      const db = getDb();
      const clinic = await clinicsService.getBySlug(db, req.params.slug);
      res.json({ clinic });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const db = getDb();
      const clinic = await clinicsService.getById(db, req.params.id, req.user!.id, req.user!.role === 'SUPER_ADMIN');
      res.json({ clinic });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id', async (req, res, next) => {
    try {
      const db = getDb();
      const clinic = await clinicsService.update(
        db,
        req.params.id,
        req.body ?? {},
        req.user!.id,
        req.user!.role === 'SUPER_ADMIN',
      );
      res.json({ clinic });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id/status', async (req, res, next) => {
    try {
      const db = getDb();
      const { status } = req.body ?? {};
      const clinic = await clinicsService.setStatus(
        db,
        req.params.id,
        status,
        req.user!.id,
        req.user!.role === 'SUPER_ADMIN',
      );
      res.json({ clinic });
    } catch (err) {
      next(err);
    }
  });

  // Map domain errors to HTTP responses.
  router.use((err: unknown, _req: unknown, res: { status: (n: number) => { json: (b: unknown) => void } }, next: (e?: unknown) => void) => {
    if (err instanceof ClinicNotFoundError) {
      res.status(404).json({ error: { code: 'CLINIC_NOT_FOUND', message: err.message } });
      return;
    }
    if (err instanceof ClinicForbiddenError) {
      res.status(403).json({ error: { code: 'CLINIC_FORBIDDEN', message: err.message } });
      return;
    }
    if (err instanceof ClinicValidationError) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: err.message } });
      return;
    }
    next(err);
  });

  return router;
}
