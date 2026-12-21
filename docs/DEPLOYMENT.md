# Deployment preparation

This document prepares for a future, explicitly approved deployment. **No remote deployment, remote migration, paid-service activation, or DNS change is authorized by this guide.** Do not execute staging/production steps until the owner approves the target environment and change window.

## Current deployment state

- The API has a Cloudflare Workers Wrangler configuration with D1 and R2 bindings.
- D1 database IDs are placeholders; resource names are examples/placeholders.
- The Next.js app has a local API rewrite to `localhost:8787`; this is not a production routing configuration.
- No Next.js Cloudflare adapter/hosting target has been selected or verified. Inspect Next.js 16.5.3 capabilities and adapter compatibility before deciding; do not migrate frameworks unnecessarily.

## Environment separation

Use independent development, staging, and production:

- Worker name and deployment environment.
- D1 database and applied migration history.
- R2 bucket and access credentials/bindings.
- Better Auth secret and base URL.
- Explicit frontend origin/CORS/trusted-origin list.
- DNS hostname and TLS configuration.

Never point local/staging configuration at production resources. Never copy production participant data into development.

## Configuration inventory

| Setting | Purpose | Handling |
|---|---|---|
| `ENVIRONMENT` | Runtime environment (`development`, `staging`, `production`) | Worker environment setting |
| `BETTER_AUTH_SECRET` | Better Auth signing/encryption secret | Secret manager / `wrangler secret`; never commit |
| `BETTER_AUTH_URL` | Public API base URL | Non-secret environment value |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins | Explicit environment value; no wildcard in production |
| `DB` | D1 binding | Bind the environment-specific D1 database |
| `QR_BUCKET` | R2 binding for QR/proof objects | Bind the environment-specific bucket |

Review current source for any newly added bindings/settings before deploying. Local values are documented in [LOCAL_SETUP.md](./LOCAL_SETUP.md).

## Cloudflare resource preparation

After approval and using an authorized Cloudflare account:

1. Create dedicated D1 databases for staging and production and record their database IDs securely.
2. Create separate R2 buckets for staging and production; set access/lifecycle policy appropriate to QR and payment-proof data.
3. Update the matching `[env.staging]` / `[env.production]` bindings in `apps/api/wrangler.toml`. Do not replace local bindings with production IDs.
4. Configure environment variables and secrets in each Worker environment. Do not place secrets in `wrangler.toml`, source, or frontend variables.
5. Confirm the selected frontend host can support the pinned Next.js runtime/features. Configure its production API proxy/base URL and allowed origin only after that review.
6. Configure DNS and TLS only with written owner approval. Do not modify GoDaddy DNS without explicit authorization.

## Migration and deployment sequence

For an approved staging release only:

1. Verify current repository revision, clean release diff, backups, test results, and rollback owner.
2. Run the approved migration against the staging D1 database only:

   ```powershell
   npm run db:migrate:staging
   ```

3. Review migration output and schema/data checks before deploying the Worker.
4. Build/test the API and frontend using the documented local/CI commands.
5. Deploy through the approved Wrangler command/process for the selected environment; there is no deploy script documented as safe to run now.
6. Verify health, auth, CORS, registration controls, payment review, and audit logging against synthetic staging data.
7. Obtain explicit production approval before repeating with production resources.

Do not run `db:migrate:staging` or any `wrangler deploy` command for this documentation task.

## DNS/domain and rollback

Record the approved hostname, DNS provider, required records, TLS status, and cutover/rollback plan before changing DNS. No GoDaddy changes have been performed. For rollback, stop new writes only under an approved incident plan, preserve a backup, restore/redeploy the last known-good application and schema-compatible state, and verify data integrity. Do not roll back migrations by deleting data.

Read [BACKUP_AND_RESTORE.md](./BACKUP_AND_RESTORE.md) and complete [PRODUCTION_CHECKLIST.md](./PRODUCTION_CHECKLIST.md) before any deployment.
