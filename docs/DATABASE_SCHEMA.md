# ClinicFlow — Database Schema Documentation

**ORM:** Drizzle ORM (`drizzle-orm`) + `pg` driver. Migrations are managed with
`drizzle-kit` and applied to the Supabase PostgreSQL project.

**Schema source of truth:** `backend/src/db/schema.ts`
**Generated SQL:** `backend/drizzle/*.sql`
**Demo seed:** `backend/drizzle/seed.sql` (fictional data, labelled DEMO)

## Tenant isolation rule

Every clinic-owned table carries a `clinic_id` column with an index. All backend
queries must scope by `clinic_id`; a clinic must never read, update, or delete
another clinic's rows. This is enforced in the service layer and verified by
tests (including tests that try to cross tenants via manipulated IDs).

## Tables

### 1. `users`
Platform users. `SUPER_ADMIN` users have `clinic_id = NULL`; clinic users carry
their clinic.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | default `gen_random_uuid()` |
| `email` | varchar(255) | **unique** |
| `password_hash` | varchar(255) | Argon2id (Phase 3); seed uses scrypt |
| `full_name` | varchar(255) | |
| `role` | varchar(32) | `SUPER_ADMIN`, `CLINIC_OWNER`, `RECEPTIONIST`, `DOCTOR` |
| `clinic_id` | uuid FK → clinics | nullable for super admin |
| `is_active` | boolean | default true |
| `created_at`, `updated_at` | timestamptz | |

Indexes: `users_email_uidx` (unique), `users_clinic_id_idx`.

### 2. `clinics`
One row per clinic. Public page route is `/clinic/{slug}`.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `name` | varchar(255) | |
| `slug` | varchar(120) | **unique** |
| `description`, `address` | text | nullable |
| `contact_number` | varchar(32) | |
| `timezone` | varchar(64) | default `Asia/Karachi` |
| `status` | varchar(32) | `PENDING`, `ACTIVE`, `SUSPENDED` |
| `booking_enabled` | boolean | default true |
| `working_days` | jsonb | 0–6 list, default `[1,2,3,4,5]` |
| `opening_time`, `closing_time` | time | booking hours |
| `owner_id` | uuid FK → users | |
| `created_at`, `updated_at` | timestamptz | |

Indexes: `clinics_slug_uidx` (unique).

### 3. `clinic_memberships`
Binds users to clinics with a per-clinic role.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `clinic_id` | uuid FK → clinics | on delete cascade |
| `user_id` | uuid FK → users | on delete cascade |
| `role` | varchar(32) | per-clinic role |
| `is_active` | boolean | default true |
| `created_at` | timestamptz | |

Indexes: `clinic_memberships_clinic_user_uidx` (unique), `clinic_memberships_user_idx`.

### 4. `doctors`
Doctor records owned by a clinic. Soft-deactivate via `is_active`; historical
bookings are never deleted.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `clinic_id` | uuid FK → clinics | **tenant scope** |
| `user_id` | uuid FK → users | nullable until doctor login is wired |
| `name` | varchar(255) | |
| `specialization` | varchar(120) | |
| `description`, `image_url` | text | nullable |
| `is_active` | boolean | |
| `daily_capacity` | integer | default 30 |
| `avg_consultation_minutes` | integer | default 15, used for wait estimates |
| `created_at`, `updated_at` | timestamptz | |

Indexes: `doctors_clinic_id_idx`.

### 5. `doctor_schedules`
Weekly schedule rows. `weekday`: 0 = Sunday … 6 = Saturday.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `doctor_id` | uuid FK → doctors | on delete cascade |
| `clinic_id` | uuid FK → clinics | **tenant scope** |
| `weekday` | integer | 0–6 |
| `start_time`, `end_time` | time | |
| `break_start`, `break_end` | time | nullable |
| `created_at` | timestamptz | |

Indexes: `doctor_schedules_doctor_weekday_uidx` (unique), `doctor_schedules_clinic_id_idx`.

### 6. `queues`
A queue belongs to a clinic; `doctor_id = NULL` means a general queue.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `clinic_id` | uuid FK → clinics | **tenant scope** |
| `doctor_id` | uuid FK → doctors | nullable (general queue) |
| `name` | varchar(255) | default `General Queue` |
| `is_active` | boolean | |
| `created_at` | timestamptz | |

Indexes: `queues_clinic_id_idx`.

### 7. `bookings`
A booking is a token in a queue. Carries **minimum patient data only** (name +
mobile); no medical records, diagnoses, or prescriptions exist in this schema.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `clinic_id` | uuid FK → clinics | **tenant scope** |
| `queue_id` | uuid FK → queues | on delete cascade |
| `doctor_id` | uuid FK → doctors | nullable; on delete set null |
| `patient_name` | varchar(255) | minimum data |
| `patient_mobile` | varchar(32) | minimum data |
| `visit_reason` | text | optional, only if clinic enables it |
| `secure_token` | varchar(64) | **unique**, unguessable status link |
| `token_prefix` | varchar(16) | default `T` |
| `token_number` | integer | per clinic+queue+date |
| `service_date` | timestamptz | local clinic date |
| `status` | varchar(32) | see states below |
| `estimated_wait_minutes` | integer | estimate, never a guaranteed time |
| `booked_by_user_id` | uuid FK → users | nullable (public bookings) |
| `cancel_reason` | text | |
| `created_at`, `updated_at` | timestamptz | |

**Status values:** `WAITING`, `CALLED`, `IN_CONSULTATION`, `COMPLETED`,
`SKIPPED`, `CANCELLED`, `NO_SHOW`.

Indexes: `bookings_secure_token_uidx` (unique),
`bookings_token_unique_uidx` (unique on clinic+queue+service_date+token_number —
prevents duplicate tokens under concurrency), `bookings_clinic_date_idx`,
`bookings_queue_status_idx`.

### 8. `token_counters`
Per-day token counter per clinic+queue. Incremented inside transactions so
concurrent bookings cannot duplicate token numbers.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `clinic_id` | uuid FK → clinics | |
| `queue_id` | uuid FK → queues | |
| `service_date` | timestamptz | |
| `last_token_number` | integer | default 0 |
| `updated_at` | timestamptz | |

Indexes: `token_counters_unique_uidx` (unique on clinic+queue+service_date).

### 9. `queue_events`
Append-only audit trail of every queue state transition.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `booking_id` | uuid FK → bookings | on delete cascade |
| `clinic_id` | uuid FK → clinics | **tenant scope** |
| `from_status`, `to_status` | varchar(32) | `from_status` null on create |
| `actor_user_id` | uuid FK → users | who made the change |
| `reason` | text | |
| `created_at` | timestamptz | |

Indexes: `queue_events_booking_idx`, `queue_events_clinic_idx`.

### 10. `notification_logs`
Every notification attempt is logged. `is_dev_simulation = true` marks mock
provider attempts; no real SMS/WhatsApp/email is sent in the MVP.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `booking_id` | uuid FK → bookings | nullable |
| `clinic_id` | uuid FK → clinics | **tenant scope** |
| `channel` | varchar(32) | `WHATSAPP`, `SMS`, `EMAIL` |
| `event_type` | varchar(64) | e.g. `BOOKING_CREATED` |
| `recipient` | varchar(255) | |
| `status` | varchar(32) | `PENDING`, `SENT`, `FAILED` |
| `error` | text | |
| `is_dev_simulation` | boolean | default true |
| `created_at` | timestamptz | |

Indexes: `notification_logs_booking_idx`, `notification_logs_clinic_idx`.

### 11. `subscription_plans`
Plan records with feature limits.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `name` | varchar(120) | |
| `description` | text | |
| `price_cents` | integer | price in cents, 0 for free |
| `features` | jsonb | feature limits |
| `is_active` | boolean | |
| `created_at` | timestamptz | |

### 12. `clinic_subscriptions`
A clinic's subscription to a plan.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `clinic_id` | uuid FK → clinics | |
| `plan_id` | uuid FK → subscription_plans | on delete restrict |
| `status` | varchar(32) | `TRIALING`, `ACTIVE`, `CANCELLED` |
| `trial_start`, `trial_end` | timestamptz | nullable |
| `current_period_start`, `current_period_end` | timestamptz | |
| `created_at`, `updated_at` | timestamptz | |

Indexes: `clinic_subscriptions_clinic_idx`.

### 13. `simulated_payments`
Simulated payment records only. **No real payment gateway in the MVP.** Every
record has `is_dev_simulation = true` and the UI must label actions clearly.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `clinic_subscription_id` | uuid FK → clinic_subscriptions | |
| `amount_cents` | integer | |
| `status` | varchar(32) | `PENDING`, `COMPLETED`, `FAILED` |
| `payment_reference` | varchar(128) | simulated reference |
| `is_dev_simulation` | boolean | default true |
| `created_at` | timestamptz | |

Indexes: `simulated_payments_subscription_idx`.

### 14. `audit_logs`
Platform-level audit trail for sensitive actions.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `actor_user_id` | uuid FK → users | on delete set null |
| `clinic_id` | uuid FK → clinics | nullable; on delete set null |
| `action` | varchar(128) | e.g. `CLINIC_SUSPENDED` |
| `entity_type` | varchar(64) | |
| `entity_id` | varchar(64) | |
| `metadata` | jsonb | |
| `created_at` | timestamptz | |

Indexes: `audit_logs_clinic_idx`, `audit_logs_actor_idx`.

## Retention considerations

- Queue history (`queue_events`) and audit logs are append-only and grow without
  bound; a retention policy (archival/deletion after N days) is defined before
  production launch (Phase 11/12).
- Patient data is minimal by design (name + mobile only). No medical data is
  stored in the MVP.
