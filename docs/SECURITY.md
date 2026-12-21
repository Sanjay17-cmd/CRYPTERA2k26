# Security notes

## Authentication and authorization

- Staff authentication uses Better Auth sessions. Protected API handlers check the active staff profile and role/permission server-side.
- Participant routes use a separate expiring participant credential. Use the `HttpOnly`, `SameSite=Lax` participant cookie or the documented bearer-token flow; a participant ID or Cryptera ID is not a credential.
- Never rely on client-side route hiding as authorization. Keep permission checks in API handlers.

## Sensitive values and environments

- Keep `BETTER_AUTH_SECRET` and other credentials in local `.dev.vars` or the deployment platform's secret store, not source control, frontend bundles, or seed data.
- Use separate development, staging, and production credentials and resources.
- Production should use HTTPS, explicit trusted origins/CORS, secure cookies, and the production API origin.
- Do not use development verification codes or dummy staff/participant data in production.

## Data handling and business rules

- Validate all client input on the server. Recalculate prices from database records; do not accept client totals as authoritative.
- Preserve database uniqueness, capacity, order, and entitlement constraints. Use additive migrations and backups before operational changes.
- Protect participant personal data and export files. Share exports only with authorized staff and retain them only as required.
- CSV export code is intended to neutralize spreadsheet formula injection; retain and test this behavior when changing exports.
- Payment screenshots and QR files are stored in R2. Treat object keys as sensitive references; enforce file type/size limits and do not expose private proof objects through public routes.
- Payment status and registration activation must be driven by server-side review/confirmation logic. No payment gateway is integrated.

## Audit and verification

Sensitive staff actions and selected participant actions write audit records. Review authorization, audit coverage, and log retention before production. Run automated tests and the manual cases in [MANUAL_TESTING_PHASE_3.md](./MANUAL_TESTING_PHASE_3.md); no security penetration test or load test is implied by these documents.

## Open security work

Production email delivery, rate-limit durability across Worker instances, operational secret rotation, retention policy, and a complete browser-level authorization review require explicit deployment/operations decisions. See [KNOWN_LIMITATIONS.md](./KNOWN_LIMITATIONS.md) and [PRODUCTION_CHECKLIST.md](./PRODUCTION_CHECKLIST.md).
