# Cryptera 2K26

Cryptera 2K26 is a local-first event registration system with a Next.js web app, a Hono API for Cloudflare Workers, shared Zod contracts, and a D1 database. The repository includes participant storefront pages and Admin/Superuser APIs. Some browser workflows still have known integration gaps; see [known limitations](docs/KNOWN_LIMITATIONS.md) before relying on them.

## Project structure

- `apps/api` - Hono REST API, Cloudflare bindings, D1 migrations, seeds, and API tests
- `apps/web` - Next.js test-registration and staff interface
- `packages/contracts` - Shared request and response schemas
- `docs/` - Installation, API, database, and operations documentation

## Included capabilities

- Staff authentication and role-based permissions
- Admin and Superuser dashboard pages and protected APIs (UI integration needs verification)
- Participant registration with opening/closing controls
- Atomic Cryptera ID allocation and duplicate-email protection
- Event, package, and QR account management
- QR replacement version history and verification-password settings
- Participant CSV export with formula-injection protection
- Append-only application audit records
- Event/package orders, manual UPI payment submissions, payment review, and participant access/history APIs
- Local D1 migrations and synthetic seed data

## Prerequisites

- Node.js 20 or later
- npm 10 or later
- Cloudflare Wrangler included as a workspace dependency

## Quick start (local development)

```powershell
npm install
Copy-Item apps\api\.env.example apps\api\.dev.vars
npm run db:migrate:local
npm run db:seed
npm run dev
```

The API is available at `http://localhost:8787`; the web application is available at `http://localhost:3000`.

Set `BETTER_AUTH_SECRET` in `apps/api/.dev.vars` to a unique value of at least 32 characters. Follow the [beginner-friendly local setup guide](docs/LOCAL_SETUP.md) for prerequisites, environment setup, and troubleshooting.

## Common commands

```powershell
npm run dev          # Run API and web locally
npm run dev:api      # Run only the API
npm run dev:web      # Run only the web application
npm test             # Run all API Vitest suites
npm run typecheck    # Type-check all workspaces
npm run build        # Build all workspaces
npm run db:generate  # Generate a new Drizzle migration from schema changes
npm run db:migrate:local
npm run db:seed
```

## Documentation

- [Local setup](docs/LOCAL_SETUP.md)
- [Participant frontend and API contract](docs/PARTICIPANT_FRONTEND.md)
- [API reference](docs/API.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database schema and relationships](docs/database.md)
- [Security notes](docs/SECURITY.md)
- [Phase 3 manual tests (24 scenarios)](docs/MANUAL_TESTING_PHASE_3.md)
- [Deployment preparation](docs/DEPLOYMENT.md)
- [Backup and restore](docs/BACKUP_AND_RESTORE.md)
- [Production checklist](docs/PRODUCTION_CHECKLIST.md)
- [Known limitations](docs/KNOWN_LIMITATIONS.md)
- [Phase 3 audit](docs/PHASE_3_AUDIT.md)
- [Automated testing guide](docs/testing.md)

## Database

The local database is `cryptera-db`. Migrations live in `apps/api/migrations/`; local seed data is in `apps/api/seeds/seed.sql`. The seed is dummy data only and must not contain real participant information.

## Important boundaries

Payments are manual UPI submissions and staff verification; there is no payment gateway. Production email delivery is not configured. Do not deploy, run remote migrations, activate paid services, or change DNS without explicit approval. Current browser workflow gaps and unverified behavior are listed in [KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md); use the manual test guide and production checklist before any live use.
