# Cryptera 2K26

Phase 1 monorepo for the Cryptera event-registration test system. It includes a Hono API for Cloudflare Workers, a Next.js frontend, and shared Zod contracts.

## Project structure

- `apps/api` - Hono REST API, Cloudflare bindings, D1 migrations, seeds, and API tests
- `apps/web` - Next.js test-registration and staff interface
- `packages/contracts` - Shared request and response schemas
- `docs/` - Installation, API, database, and operations documentation

## Implemented Phase 1 features

- Staff authentication and role-based permissions
- Admin and Superuser dashboards
- Participant test registration with opening/closing controls
- Atomic Cryptera ID allocation and duplicate-email protection
- Event, package, and QR account management
- QR replacement version history and verification-password settings
- Participant CSV export with formula-injection protection
- Append-only application audit records
- Local D1 migrations and dummy seed data

## Prerequisites

- Node.js 20 or later
- npm 10 or later
- Cloudflare Wrangler included as a workspace dependency

## Quick start

```powershell
npm install
Copy-Item apps\api\.env.example apps\api\.dev.vars
npm run db:migrate:local
npm run db:seed
npm run dev
```

The API is available at `http://localhost:8787`; the web application is available at `http://localhost:3000`.

Set `BETTER_AUTH_SECRET` to a unique value of at least 32 characters. See [the environment guide](docs/environment.md).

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

- [Installation guide](docs/installation.md)
- [API endpoint and role documentation](docs/api.md)
- [Database schema and relationships](docs/database.md)
- [Environment, migration, backup, and deployment guide](docs/environment-and-operations.md)
- [Test execution guide](docs/testing.md)

## Database

The local database is `cryptera-db`. Migrations live in `apps/api/migrations/`; local seed data is in `apps/api/seeds/seed.sql`. The seed is dummy data only and must not contain real participant information.

## Phase 1 boundaries

Not included: real payment submission or verification, automatic email, participant login/dashboard, team registration, a full public homepage, and production-domain deployment.
