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
