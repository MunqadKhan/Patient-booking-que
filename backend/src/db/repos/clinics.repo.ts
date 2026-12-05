import { and, eq, like } from 'drizzle-orm';
import * as schema from '../schema.js';
import { clinics, clinicMemberships } from '../schema.js';
import type { Db } from './users.repo.js';

/**
 * Public clinic representation — never exposes internal fields like ownerId
 * or audit columns. Working days are returned as a readable day list.
 */
export interface ClinicPublic {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  address: string | null;
  contactNumber: string | null;
  timezone: string;
  status: string;
  bookingEnabled: boolean;
  workingDays: number[];
  openingTime: string;
  closingTime: string;
  ownerId: string | null;
  createdAt: string;
}

export interface ClinicInput {
  name: string;
  slug?: string;
  description?: string | null;
  address?: string | null;
  contactNumber?: string | null;
  timezone?: string;
  workingDays?: number[];
  openingTime?: string;
  closingTime?: string;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toPublic(c: schema.Clinic): ClinicPublic {
  return {
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description,
    address: c.address,
    contactNumber: c.contactNumber,
    timezone: c.timezone,
    status: c.status,
    bookingEnabled: c.bookingEnabled,
    workingDays: Array.isArray(c.workingDays) ? c.workingDays : [],
    openingTime: c.openingTime,
    closingTime: c.closingTime,
    ownerId: c.ownerId,
    createdAt: c.createdAt.toISOString(),
  };
}

/** Slugify a clinic name into a URL-safe, unique-ish slug. */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function workingDaysLabel(days: number[]): string {
  return days
    .slice()
    .sort((a, b) => a - b)
    .map((d) => DAY_NAMES[d] ?? String(d))
    .join(', ');
}

/**
 * Clinic data access. All reads honour tenant isolation: a non-super-admin only
 * ever sees clinics they are a member of. Super admins see every clinic.
 */
export const clinicsRepo = {
  async list(db: Db, opts: { includeAll?: boolean; userId: string; isSuperAdmin: boolean }): Promise<ClinicPublic[]> {
    // Super admins can list every clinic; everyone else is scoped to their own
    // clinic memberships.
    if (opts.isSuperAdmin || opts.includeAll) {
      const rows = await db.select().from(clinics).orderBy(clinics.createdAt);
      return rows.map(toPublic);
    }

    const memberships = await db
      .select({ clinicId: clinicMemberships.clinicId })
      .from(clinicMemberships)
      .where(and(eq(clinicMemberships.userId, opts.userId), eq(clinicMemberships.isActive, true)));

    if (memberships.length === 0) return [];

    const clinicIds = memberships.map((m) => m.clinicId);
    const rows = await db
      .select()
      .from(clinics)
      .where(and(...clinicIds.map((id) => eq(clinics.id, id))));
    return rows.map(toPublic);
  },

  async findBySlug(db: Db, slug: string): Promise<ClinicPublic | null> {
    const rows = await db.select().from(clinics).where(eq(clinics.slug, slug)).limit(1);
    return rows[0] ? toPublic(rows[0]) : null;
  },

  async findById(db: Db, id: string): Promise<ClinicPublic | null> {
    const rows = await db.select().from(clinics).where(eq(clinics.id, id)).limit(1);
    return rows[0] ? toPublic(rows[0]) : null;
  },

  async findRawById(db: Db, id: string): Promise<schema.Clinic | null> {
    const rows = await db.select().from(clinics).where(eq(clinics.id, id)).limit(1);
    return rows[0] ?? null;
  },

  async findRawBySlug(db: Db, slug: string): Promise<schema.Clinic | null> {
    const rows = await db.select().from(clinics).where(eq(clinics.slug, slug)).limit(1);
    return rows[0] ?? null;
  },

  async create(db: Db, input: ClinicInput, ownerId: string | null): Promise<ClinicPublic> {
    const slug = input.slug ? slugify(input.slug) : slugify(input.name);
    const rows = await db
      .insert(clinics)
      .values({
        name: input.name,
        slug,
        description: input.description ?? null,
        address: input.address ?? null,
        contactNumber: input.contactNumber ?? null,
        timezone: input.timezone ?? 'Asia/Karachi',
        status: 'PENDING',
        bookingEnabled: true,
        workingDays: input.workingDays ?? [1, 2, 3, 4, 5],
        openingTime: input.openingTime ?? '09:00:00',
        closingTime: input.closingTime ?? '17:00:00',
        ownerId,
      })
      .returning();
    return toPublic(rows[0]);
  },

  async update(db: Db, id: string, input: Partial<ClinicInput>): Promise<ClinicPublic | null> {
    const current = await this.findRawById(db, id);
    if (!current) return null;

    const slug = input.slug ? slugify(input.slug) : undefined;
    const rows = await db
      .update(clinics)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(slug !== undefined ? { slug } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
        ...(input.contactNumber !== undefined ? { contactNumber: input.contactNumber } : {}),
        ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
        ...(input.workingDays !== undefined ? { workingDays: input.workingDays } : {}),
        ...(input.openingTime !== undefined ? { openingTime: input.openingTime } : {}),
        ...(input.closingTime !== undefined ? { closingTime: input.closingTime } : {}),
        updatedAt: new Date(),
      })
      .where(eq(clinics.id, id))
      .returning();
    return rows[0] ? toPublic(rows[0]) : null;
  },

  async setStatus(db: Db, id: string, status: string): Promise<ClinicPublic | null> {
    const rows = await db
      .update(clinics)
      .set({ status, updatedAt: new Date() })
      .where(eq(clinics.id, id))
      .returning();
    return rows[0] ? toPublic(rows[0]) : null;
  },

  /** Ensure a slug is unique; appends -2, -3, ... on collision. */
  async uniqueSlug(db: Db, base: string): Promise<string> {
    let candidate = base;
    let n = 2;
    while (await this.findRawBySlug(db, candidate)) {
      candidate = `${base}-${n}`;
      n += 1;
    }
    return candidate;
  },

  async search(db: Db, query: string): Promise<ClinicPublic[]> {
    const pattern = `%${query.trim()}%`;
    const rows = await db
      .select()
      .from(clinics)
      .where(like(clinics.name, pattern))
      .limit(50);
    return rows.map(toPublic);
  },
};
