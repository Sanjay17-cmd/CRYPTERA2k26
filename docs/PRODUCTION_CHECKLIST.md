# Production readiness checklist

Current status: **Not approved for production deployment.** No remote resources, DNS, production settings, or paid services were changed for this task.

Mark each item `PASS`, `FAIL`, `NOT TESTED`, or `BLOCKED`, attach evidence, and obtain owner sign-off before production.

## Product and data

- [ ] Participant registration works end-to-end using the active form version.
- [ ] Duplicate registration is rejected without creating extra records.
- [ ] Event/package catalogue, category filtering, package contents, and prices match server data.
- [ ] Cart preview and order creation contracts match; totals are server-calculated; retries are idempotent.
- [ ] Duplicate entitlements, capacity limits, and reservation expiry are verified.
- [ ] QR image and payment-proof upload/read flows are verified.
- [ ] Payment submission, duplicate UTR detection, approval/rejection, and registration activation are verified.
- [ ] Participant access/history is private and reflects authoritative server state.
- [ ] Admin/Superuser dashboards display live data and their controls call the intended APIs.
- [ ] CSV/XLSX exports are permission-checked and formula-injection-safe.
- [ ] Manual email-response tracking is distinct from automated email sending.
- [ ] The user has completed all applicable cases in [MANUAL_TESTING_PHASE_3.md](./MANUAL_TESTING_PHASE_3.md).

## Security and operations

- [ ] Production secrets are unique, stored in the platform secret manager, and not present in Git/build artifacts.
- [ ] Production Better Auth URL, secure cookie behavior, trusted origins, and explicit CORS are verified over HTTPS.
- [ ] Staff role/permission checks and participant order ownership are tested directly at the API.
- [ ] Rate limits, verification delivery, data retention, audit access/retention, and incident ownership are approved.
- [ ] D1/R2 access controls, backup retention, and a successful isolated restore rehearsal are documented.
- [ ] No synthetic seed data or development verification codes are enabled in production.
- [ ] Privacy notice/consent, participant-data access, and retention/deletion obligations are reviewed by the owner.

## Cloudflare and frontend deployment

- [ ] Dedicated production D1 and R2 resources are approved and configured; placeholders are replaced only in the production environment.
- [ ] Next.js hosting target and compatibility are evaluated for the pinned Next.js version; no unverified framework/adapter migration is included.
- [ ] Worker bindings, environment variables, secrets, and production API origin are reviewed.
- [ ] Migrations are reviewed and applied to staging first; migration/rollback plan is approved.
- [ ] DNS/domain/TLS plan is approved. No GoDaddy change occurs without explicit approval.
- [ ] Monitoring, alerting, logs, backups, incident response, and rollback owners are assigned.
- [ ] Staging smoke tests pass using synthetic data.
- [ ] Production deployment, remote migration, paid service activation, and DNS cutover have explicit owner approval.

## Build and verification evidence

- [ ] `npm run typecheck` passes.
- [ ] `npm test` passes, including critical API/database/auth cases.
- [ ] `npm run build` passes.
- [ ] Lint has been run if/when a lint script is defined; currently there is no root lint script.
- [ ] Manual tests are recorded; no load/traffic testing is required by Phase 3.
- [ ] Delivery report distinguishes tested outcomes from untested or blocked areas.
