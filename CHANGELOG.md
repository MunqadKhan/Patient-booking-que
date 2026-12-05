# CHANGELOG

All notable changes to this project are documented here. Format follows Keep a Changelog.

## [Unreleased] — 2026-12-05

### Phase 0 — Inspect and plan

- Inspected repository: new/empty project (only `README.md`), clean git tree on
  `arena/608ae09d-patient-booking-que`.
- Verified toolchain: Node v22.22.3, npm 10.9.8, yarn 1.22.22, git 2.39.5 available.
- Identified missing tools: Docker, PostgreSQL, pnpm (not required).
- **User approved deployment target: GitHub (repo) + Supabase (database) + Vercel (hosting),
  all free tiers. Decision recorded: use Supabase-managed PostgreSQL as the database;
  skip local PostgreSQL install and Docker Compose.**
- Verified Supabase and Vercel connectors are enabled and provide full management tools.
- Created `PROJECT_STATUS.md` with repository assessment, environment check, and the
  approved Phase 1 local setup plan.

### Phase 1 — Foundation

- Created root npm workspace (`backend`, `frontend`) with unified `dev`, `build`, `lint`,
  `typecheck`, and `test` scripts.
- **Backend skeleton:** Express + TypeScript (NodeNext ESM) with startup environment
  validation, `/api/v1/health` and `/health` endpoints, CORS allowlist scoped to
  `FRONTEND_URL`, graceful shutdown, ESLint + Prettier, `.env.example`.
- **Frontend skeleton:** React 18 + TypeScript + Vite 6 + Tailwind CSS 4 shell with a
  live backend health indicator that calls the real API.
- Tested: lint (0 errors), typecheck, and production build pass for both packages.
- Live test: backend on `:4000` and frontend on `:5173` run together; health endpoint
  responds; CORS allowlist verified (allowed origin gets CORS headers, blocked origin
  does not).
- No database, auth, or product features yet — Phase 1 is a verified skeleton.

### Phase 2 — Database

- **Prisma replaced with Drizzle ORM + `pg` driver** (user approved): Prisma's engine
  binaries require `binaries.prisma.sh`, which is unreachable from this environment.
  Drizzle + pg verified working (smoke test passed); PostgreSQL stack unchanged.
- Created Supabase project `clinicflow` (free plan, ref `ebcsgkkiwcqkmiepldps`).
- Added full normalized schema for all 14 entities in `backend/src/db/schema.ts` with
  FKs, unique constraints, and tenant-scoped indexes; documented in
  `docs/DATABASE_SCHEMA.md`.
- Generated and applied the first migration to Supabase; verified via `pg_class` /
  `pg_indexes` that all tables and 6 critical unique indexes exist.
- Added fictional demo seed (`drizzle/seed.sql` + `src/db/seed.ts` runner): 2 clinics,
  5 users, 3 doctors, 5 queues, 3 plans, 2 subscriptions; applied and verified.
- Added backend test suite (Vitest + Supertest): health endpoint tests + database
  smoke test that skips gracefully when no DB is reachable. Added `db:generate`,
  `db:migrate`, `db:seed` scripts.
- QA: lint 0 errors/warnings, typecheck pass, tests 4/4 passed, build pass.
- **Environment limitation documented:** sandbox cannot reach `db.*.supabase.co` or apt
  repos, so DB migrations/seed run via the Supabase connector; integration tests run in
  CI/deployment.

### Phase 3 — Authentication and permissions

- Added Argon2id password hashing with a timing-safe login flow (dummy-hash verification
  for unknown users).
- Added server-managed sessions (`express-session`) with MemoryStore (local) and
  PostgresSessionStore (production); new `sessions` table via migration
  `0002_odd_shaman.sql` applied to Supabase.
- Added auth API: `POST /auth/login` (rate-limited), `POST /auth/logout`,
  `GET /auth/me`; CSRF tokens required on all state-changing requests.
- Added authorization middleware: `requireAuth`, `requireRole`,
  `requireClinicMembership` (server-side tenant isolation checks).
- Added repository layer (`users.repo.ts`, `memberships.repo.ts`) and super-admin
  bootstrap script (`npm run bootstrap:admin`).
- Frontend: react-router with login page, auth provider (session restore), protected
  route guard, authenticated dashboard shell, and an API client with credentials + CSRF.
- Tests: backend 29/29 passed (password, service, routes, middleware, cross-tenant
  isolation); frontend lint/typecheck/build clean.
- Live test: backend + frontend together; health, 401 unauthenticated, 400 validation,
  and frontend serving all verified.

### Phase 4 — Clinic management

- **Backend** (`backend/src/modules/clinics/`):
  - `clinics.repo.ts` — data access for the `clinics` table: list (tenant-scoped by
    membership), search, find-by-id/slug, create, update, set-status, and unique-slug
    generation (`-2`, `-3`, ... on collision). Public shape never leaks internal fields.
  - `clinics.service.ts` — business logic + validation: name/slug/working-days/time
    validation, tenant-isolation check (`assertClinicAccess`), owner/Super-Admin
    permission rules for edits and status changes.
  - `clinics.routes.ts` — `GET /clinics`, `GET /clinics/search` (Super Admin),
    `POST /clinics` (Super Admin), `GET /clinics/:id` (tenant-scoped),
    `GET /clinics/slug/:slug` (public page), `PATCH /clinics/:id`,
    `PATCH /clinics/:id/status`. Mounted under `/api/v1/clinics`.
- **Frontend** (`frontend/src/features/clinics/`):
  - `clinics-api.ts` — API client + helpers (working-days label, time formatting).
  - `ClinicForm.tsx` — shared clinic profile + operating-hours form (name, slug,
    description, address, contact, timezone, working-days toggles, opening/closing).
  - `ClinicsPage.tsx` — clinics list; Super Admin can create a clinic inline.
  - `ClinicDetailPage.tsx` — owner dashboard with profile view/edit and status toggle.
  - `App.tsx` — dashboard layout shell with top nav (Overview / Clinics), wiring the
    new routes under the protected layout.
- **Tests**: backend 40/40 passed (11 new clinics tests covering listing, auth
  requirement, Super-Admin-only creation, validation, tenant isolation on read,
  status changes, and public slug resolution). Frontend typecheck/lint/build clean.
