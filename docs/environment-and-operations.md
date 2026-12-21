# Environment and operations

## Environment variables

Copy `apps/api/.env.example` to `apps/api/.dev.vars` for local development.

| Variable | Required | Description |
|---|---:|---|
| `ENVIRONMENT` | Yes | `development`, `staging`, or `production` |
| `BETTER_AUTH_SECRET` | Yes | Long random Better Auth secret; at least 32 characters |
| `BETTER_AUTH_URL` | Yes | Public local or deployed API base URL |
| `CORS_ORIGINS` | No | Comma-separated explicit frontend origins |

Do not put real secrets in source files or seed data.

## Migrations

Add schema changes through a fresh migration instead of editing old migrations or deleting participant data:

```powershell
npm run db:generate
npm run db:migrate:local
```

Remote migration commands are not run as part of local development.

## Seed data

The seed creates dummy categories, registration control, a form version, permissions, and an empty participant state. Replace or extend it only with synthetic development data.

```powershell
npm run db:seed
```

## Backup and restore

Use Wrangler or Cloudflare dashboard export/backup features for D1. For participant reporting, use the CSV export endpoint; it is separate from database backup.

Before restore:

1. Stop writes.
2. Preserve a copy of the current database.
3. Restore the chosen backup.
4. Run migrations.
5. Verify participant counts and the latest audit log.

## Deployment preparation

Before staging or production:

1. Set real D1 and R2 IDs in `wrangler.toml`.
2. Configure secrets in Wrangler, never in frontend code.
3. Set explicit production CORS origins.
4. Set `BETTER_AUTH_URL` and `BETTER_AUTH_SECRET`.
5. Run migrations in the target environment.
6. Configure secure cookies and auth origins.
7. Verify permissions and CSV formula neutralization.
8. Run the complete test suite.

This repository intentionally does not execute remote deployment or database commands.
