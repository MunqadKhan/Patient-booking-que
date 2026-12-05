import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  integer,
  boolean,
  jsonb,
  text,
  time,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

/**
 * ClinicFlow database schema.
 *
 * Tenant isolation rule: every clinic-owned table carries a `clinic_id` column with an
 * index, and all backend queries must scope by it. Cross-clinic access is prevented at
 * the service layer and verified by tests.
 */

// ---------------------------------------------------------------------------
// Users and clinics
// ---------------------------------------------------------------------------

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: varchar('email', { length: 255 }).notNull(),
    passwordHash: varchar('password_hash', { length: 255 }).notNull(),
    fullName: varchar('full_name', { length: 255 }).notNull(),
    role: varchar('role', { length: 32 }).notNull().default('RECEPTIONIST'),
    // Nullable: SUPER_ADMIN users are platform-level and not attached to a clinic.
    clinicId: uuid('clinic_id'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('users_email_uidx').on(table.email),
    index('users_clinic_id_idx').on(table.clinicId),
  ],
);

export const clinics = pgTable(
  'clinics',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 255 }).notNull(),
    slug: varchar('slug', { length: 120 }).notNull(),
    description: text('description'),
    address: text('address'),
    contactNumber: varchar('contact_number', { length: 32 }),
    timezone: varchar('timezone', { length: 64 }).notNull().default('Asia/Karachi'),
    status: varchar('status', { length: 32 }).notNull().default('PENDING'),
    bookingEnabled: boolean('booking_enabled').notNull().default(true),
    // 0-6 integer list, e.g. [1, 2, 3, 4, 5] for Mon-Fri. Stored as jsonb so the
    // default literal is valid SQL on every PostgreSQL version.
    workingDays: jsonb('working_days').notNull().default([1, 2, 3, 4, 5]),
    openingTime: time('opening_time').notNull(),
    closingTime: time('closing_time').notNull(),
    ownerId: uuid('owner_id').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('clinics_slug_uidx').on(table.slug)],
);

export const clinicMemberships = pgTable(
  'clinic_memberships',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: varchar('role', { length: 32 }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('clinic_memberships_clinic_user_uidx').on(table.clinicId, table.userId),
    index('clinic_memberships_user_idx').on(table.userId),
  ],
);

// ---------------------------------------------------------------------------
// Doctors and schedules
// ---------------------------------------------------------------------------

export const doctors = pgTable(
  'doctors',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').references(() => users.id),
    name: varchar('name', { length: 255 }).notNull(),
    specialization: varchar('specialization', { length: 120 }).notNull(),
    description: text('description'),
    imageUrl: text('image_url'),
    isActive: boolean('is_active').notNull().default(true),
    dailyCapacity: integer('daily_capacity').notNull().default(30),
    avgConsultationMinutes: integer('avg_consultation_minutes').notNull().default(15),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('doctors_clinic_id_idx').on(table.clinicId)],
);

export const doctorSchedules = pgTable(
  'doctor_schedules',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    doctorId: uuid('doctor_id')
      .notNull()
      .references(() => doctors.id, { onDelete: 'cascade' }),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'cascade' }),
    // 0 = Sunday ... 6 = Saturday
    weekday: integer('weekday').notNull(),
    startTime: time('start_time').notNull(),
    endTime: time('end_time').notNull(),
    breakStart: time('break_start'),
    breakEnd: time('break_end'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('doctor_schedules_doctor_weekday_uidx').on(table.doctorId, table.weekday),
    index('doctor_schedules_clinic_id_idx').on(table.clinicId),
  ],
);

// ---------------------------------------------------------------------------
// Queues and bookings
// ---------------------------------------------------------------------------

export const queues = pgTable(
  'queues',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'cascade' }),
    // Null means a general (non-doctor-specific) queue
    doctorId: uuid('doctor_id').references(() => doctors.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 255 }).notNull().default('General Queue'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('queues_clinic_id_idx').on(table.clinicId)],
);

export const bookings = pgTable(
  'bookings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'cascade' }),
    queueId: uuid('queue_id')
      .notNull()
      .references(() => queues.id, { onDelete: 'cascade' }),
    doctorId: uuid('doctor_id').references(() => doctors.id, { onDelete: 'set null' }),
    // Minimum patient data: name + mobile only. No medical data in the MVP.
    patientName: varchar('patient_name', { length: 255 }).notNull(),
    patientMobile: varchar('patient_mobile', { length: 32 }).notNull(),
    visitReason: text('visit_reason'),
    // Cryptographically secure, unguessable status link token
    secureToken: varchar('secure_token', { length: 64 }).notNull(),
    tokenPrefix: varchar('token_prefix', { length: 16 }).notNull().default('T'),
    tokenNumber: integer('token_number').notNull(),
    serviceDate: timestamp('service_date', { withTimezone: true }).notNull(),
    // WAITING | CALLED | IN_CONSULTATION | COMPLETED | SKIPPED | CANCELLED | NO_SHOW
    status: varchar('status', { length: 32 }).notNull().default('WAITING'),
    estimatedWaitMinutes: integer('estimated_wait_minutes'),
    bookedByUserId: uuid('booked_by_user_id').references(() => users.id),
    cancelReason: text('cancel_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('bookings_secure_token_uidx').on(table.secureToken),
    uniqueIndex('bookings_token_unique_uidx').on(
      table.clinicId,
      table.queueId,
      table.serviceDate,
      table.tokenNumber,
    ),
    index('bookings_clinic_date_idx').on(table.clinicId, table.serviceDate),
    index('bookings_queue_status_idx').on(table.queueId, table.status),
  ],
);

export const tokenCounters = pgTable(
  'token_counters',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'cascade' }),
    queueId: uuid('queue_id')
      .notNull()
      .references(() => queues.id, { onDelete: 'cascade' }),
    serviceDate: timestamp('service_date', { withTimezone: true }).notNull(),
    lastTokenNumber: integer('last_token_number').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('token_counters_unique_uidx').on(table.clinicId, table.queueId, table.serviceDate),
  ],
);

export const queueEvents = pgTable(
  'queue_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'cascade' }),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'cascade' }),
    fromStatus: varchar('from_status', { length: 32 }),
    toStatus: varchar('to_status', { length: 32 }).notNull(),
    actorUserId: uuid('actor_user_id').references(() => users.id),
    reason: text('reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('queue_events_booking_idx').on(table.bookingId),
    index('queue_events_clinic_idx').on(table.clinicId),
  ],
);

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export const notificationLogs = pgTable(
  'notification_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    bookingId: uuid('booking_id').references(() => bookings.id, { onDelete: 'cascade' }),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'cascade' }),
    channel: varchar('channel', { length: 32 }).notNull(),
    eventType: varchar('event_type', { length: 64 }).notNull(),
    recipient: varchar('recipient', { length: 255 }),
    status: varchar('status', { length: 32 }).notNull().default('PENDING'),
    error: text('error'),
    // True for every mock provider attempt in development
    isDevSimulation: boolean('is_dev_simulation').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('notification_logs_booking_idx').on(table.bookingId),
    index('notification_logs_clinic_idx').on(table.clinicId),
  ],
);

// ---------------------------------------------------------------------------
// Subscriptions and payments (simulated)
// ---------------------------------------------------------------------------

export const subscriptionPlans = pgTable('subscription_plans', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 120 }).notNull(),
  description: text('description'),
  priceCents: integer('price_cents').notNull().default(0),
  features: jsonb('features').notNull().default({}),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const clinicSubscriptions = pgTable(
  'clinic_subscriptions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'cascade' }),
    planId: uuid('plan_id')
      .notNull()
      .references(() => subscriptionPlans.id, { onDelete: 'restrict' }),
    status: varchar('status', { length: 32 }).notNull().default('TRIALING'),
    trialStart: timestamp('trial_start', { withTimezone: true }),
    trialEnd: timestamp('trial_end', { withTimezone: true }),
    currentPeriodStart: timestamp('current_period_start', { withTimezone: true }),
    currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('clinic_subscriptions_clinic_idx').on(table.clinicId)],
);

export const simulatedPayments = pgTable(
  'simulated_payments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clinicSubscriptionId: uuid('clinic_subscription_id')
      .notNull()
      .references(() => clinicSubscriptions.id, { onDelete: 'cascade' }),
    amountCents: integer('amount_cents').notNull(),
    status: varchar('status', { length: 32 }).notNull().default('PENDING'),
    paymentReference: varchar('payment_reference', { length: 128 }),
    isDevSimulation: boolean('is_dev_simulation').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('simulated_payments_subscription_idx').on(table.clinicSubscriptionId)],
);

// ---------------------------------------------------------------------------
// Audit
// ---------------------------------------------------------------------------

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    clinicId: uuid('clinic_id').references(() => clinics.id, { onDelete: 'set null' }),
    action: varchar('action', { length: 128 }).notNull(),
    entityType: varchar('entity_type', { length: 64 }).notNull(),
    entityId: varchar('entity_id', { length: 64 }),
    metadata: jsonb('metadata').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('audit_logs_clinic_idx').on(table.clinicId),
    index('audit_logs_actor_idx').on(table.actorUserId),
  ],
);

// ---------------------------------------------------------------------------
// Sessions (server-managed sessions persistence)
// ---------------------------------------------------------------------------

export const sessions = pgTable(
  'sessions',
  {
    sid: varchar('sid', { length: 128 }).primaryKey(),
    data: jsonb('data').notNull(),
    expires: timestamp('expires', { withTimezone: true }).notNull(),
  },
  (table) => [index('sessions_expires_idx').on(table.expires)],
);

export type Clinic = typeof clinics.$inferSelect;
export type Doctor = typeof doctors.$inferSelect;
export type Booking = typeof bookings.$inferSelect;
export type User = typeof users.$inferSelect;
