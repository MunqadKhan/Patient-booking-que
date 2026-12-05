import type { Db } from '../../db/repos/users.repo.js';
import { clinicsRepo, slugify, type ClinicInput, type ClinicPublic } from '../../db/repos/clinics.repo.js';
import { membershipsRepo } from '../../db/repos/memberships.repo.js';

/**
 * Clinic management service. Wraps the clinics repository with validation and
 * the business rules for the Phase 4 clinic-management flow:
 *
 * - Super Admins create and onboard clinics.
 * - A clinic's owner (or a Super Admin) edits the clinic profile and hours.
 * - Clinic status (PENDING / ACTIVE / SUSPENDED) is toggled by Super Admins.
 * - Every read honours tenant isolation.
 */

export class ClinicNotFoundError extends Error {
  constructor() {
    super('Clinic not found.');
    this.name = 'ClinicNotFoundError';
  }
}

export class ClinicForbiddenError extends Error {
  constructor() {
    super('You do not have permission to manage this clinic.');
    this.name = 'ClinicForbiddenError';
  }
}

export class ClinicValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ClinicValidationError';
  }
}

const VALID_STATUSES = new Set(['PENDING', 'ACTIVE', 'SUSPENDED']);

function isValidWorkingDays(days: unknown): days is number[] {
  if (!Array.isArray(days) || days.length === 0) return false;
  return days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6);
}

function isValidTime(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value);
}

export interface ListClinicsParams {
  userId: string;
  isSuperAdmin: boolean;
  query?: string;
}

export const clinicsService = {
  async list(db: Db, params: ListClinicsParams): Promise<ClinicPublic[]> {
    if (params.query && params.query.trim()) {
      return clinicsRepo.search(db, params.query);
    }
    return clinicsRepo.list(db, { userId: params.userId, isSuperAdmin: params.isSuperAdmin });
  },

  async getById(db: Db, id: string, userId: string, isSuperAdmin: boolean): Promise<ClinicPublic> {
    const clinic = await clinicsRepo.findById(db, id);
    if (!clinic) throw new ClinicNotFoundError();
    await assertClinicAccess(db, id, userId, isSuperAdmin);
    return clinic;
  },

  async getBySlug(db: Db, slug: string): Promise<ClinicPublic> {
    const clinic = await clinicsRepo.findBySlug(db, slug);
    if (!clinic) throw new ClinicNotFoundError();
    return clinic;
  },

  async create(db: Db, input: ClinicInput, ownerId: string): Promise<ClinicPublic> {
    if (!input.name || !input.name.trim()) {
      throw new ClinicValidationError('Clinic name is required.');
    }

    // Enforce a unique slug regardless of whether one was supplied.
    const baseSlug = slugify(input.slug ?? input.name);
    if (!baseSlug) throw new ClinicValidationError('A valid clinic slug is required.');
    const slug = await clinicsRepo.uniqueSlug(db, baseSlug);

    if (input.workingDays !== undefined && !isValidWorkingDays(input.workingDays)) {
      throw new ClinicValidationError('Working days must be a non-empty array of 0-6.');
    }
    if (input.openingTime !== undefined && !isValidTime(input.openingTime)) {
      throw new ClinicValidationError('Opening time must be a valid time (HH:MM).');
    }
    if (input.closingTime !== undefined && !isValidTime(input.closingTime)) {
      throw new ClinicValidationError('Closing time must be a valid time (HH:MM).');
    }

    return clinicsRepo.create(db, { ...input, slug }, ownerId);
  },

  async update(
    db: Db,
    id: string,
    input: Partial<ClinicInput>,
    userId: string,
    isSuperAdmin: boolean,
  ): Promise<ClinicPublic> {
    const existing = await clinicsRepo.findRawById(db, id);
    if (!existing) throw new ClinicNotFoundError();

    await assertClinicAccess(db, id, userId, isSuperAdmin);

    if (input.workingDays !== undefined && !isValidWorkingDays(input.workingDays)) {
      throw new ClinicValidationError('Working days must be a non-empty array of 0-6.');
    }
    if (input.openingTime !== undefined && !isValidTime(input.openingTime)) {
      throw new ClinicValidationError('Opening time must be a valid time (HH:MM).');
    }
    if (input.closingTime !== undefined && !isValidTime(input.closingTime)) {
      throw new ClinicValidationError('Closing time must be a valid time (HH:MM).');
    }

    const updated = await clinicsRepo.update(db, id, input);
    if (!updated) throw new ClinicNotFoundError();
    return updated;
  },

  async setStatus(
    db: Db,
    id: string,
    status: string,
    userId: string,
    isSuperAdmin: boolean,
  ): Promise<ClinicPublic> {
    if (!VALID_STATUSES.has(status)) {
      throw new ClinicValidationError(`Status must be one of: ${[...VALID_STATUSES].join(', ')}.`);
    }
    const existing = await clinicsRepo.findRawById(db, id);
    if (!existing) throw new ClinicNotFoundError();

    if (!isSuperAdmin) {
      // Only the clinic owner may change status; membership alone is not enough.
      if (existing.ownerId !== userId) throw new ClinicForbiddenError();
    }

    const updated = await clinicsRepo.setStatus(db, id, status);
    if (!updated) throw new ClinicNotFoundError();
    return updated;
  },
};

/**
 * Tenant isolation: a user may access a clinic only if they are a Super Admin
 * or hold an active membership in that clinic.
 */
async function assertClinicAccess(
  db: Db,
  clinicId: string,
  userId: string,
  isSuperAdmin: boolean,
): Promise<void> {
  if (isSuperAdmin) return;
  const membership = await membershipsRepo.findActive(db, userId, clinicId);
  if (!membership) throw new ClinicForbiddenError();
}
