# Local setup

These steps use local Wrangler/D1 only. They do not create or change Cloudflare resources.

## Prerequisites

- Node.js 20 or newer and npm.
- Git and an available terminal.

Check versions:

```powershell
node --version
npm --version
```

## Install and configure

From the repository root:

```powershell
npm install
Copy-Item apps\api\.env.example apps\api\.dev.vars
```

Edit `apps/api/.dev.vars`. Set a unique `BETTER_AUTH_SECRET` of at least 32 characters. Keep `.dev.vars` private and untracked. The local example values are for development only.

## Initialize local D1 and run

```powershell
npm run db:migrate:local
npm run db:seed
npm run dev
```

- Web: `http://localhost:3000`
- API: `http://localhost:8787`
- Health: `http://localhost:8787/api/health`

The seed is synthetic development data. Do not put real participant information in seed files. Do not run `db:seed-reset` against data you need to preserve.

## Useful commands

```powershell
npm run dev:api
npm run dev:web
npm test
npm run typecheck
npm run build
npm run db:generate
npm run db:migrate:local
npm run db:seed
```

There is no root lint script currently. Do not report lint as passing unless a repository lint command is added and run.

## Troubleshooting

- If either port is in use, stop the conflicting local process or adjust the local service configuration consistently.
- If Better Auth reports an invalid secret, set a private random secret in `.dev.vars`; do not commit it.
- If a local schema is stale, inspect migration state and apply the pending local migrations. Do not reset D1 as a troubleshooting shortcut.
- Functional test procedures and known blockers are documented in [MANUAL_TESTING_PHASE_3.md](./MANUAL_TESTING_PHASE_3.md) and [KNOWN_LIMITATIONS.md](./KNOWN_LIMITATIONS.md).
