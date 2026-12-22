# Known limitations

This list reflects source inspection, not a complete runtime or manual test. Re-check each item after changes and record evidence before claiming it is resolved.

## Participant workflow and UI

- **Fixed in the current worktree:** migration `0008_normalize_registration_form_version_uuid.sql` normalizes legacy `form-version-1` data to UUID `00000000-0000-4000-8000-000000000001`, and the participant page now uses the active form UUID returned by `/api/public/registration-form`. Re-verify this with a fresh local D1 and actual browser registration.
- **Registration email verification:** Email verification endpoints exist, but the participant registration page does not include them in its signup flow. There is also no production email delivery provider.
- **Payment QR rendering:** The checkout destination `/payment/<orderId>` has a dynamic page that fetches the order and active QR, but displays the R2 object key instead of rendering the QR image. A separate legacy `/payment` page also requests `/api/public/orders` without an ID; the normal checkout link uses the dynamic route.
- **Participant history UI:** An API returns authenticated participant orders/registrations/payments, but the current “My registration” page primarily displays stored profile data and does not present that history.
- **Staff dashboard UI:** Admin/Superuser login now authenticates and checks role access. Parts of the dashboards still contain static/mock content; verify each dashboard against live APIs before operational use.
- **Capacity/package availability presentation:** Public data/UI may not expose all package associations and remaining capacity needed for accurate availability messaging; verify returned fields and user-facing behavior.

## Delivery and infrastructure

- No production email provider or email delivery workflow is configured. Development verification codes may be returned locally; that is not production delivery.
- No payment gateway is integrated. Payments are manual UPI submissions and staff review.
- The QR and proof APIs use R2 object keys, but UI upload/rendering workflows need end-to-end verification.
- Wrangler D1 IDs are placeholders. Local Next.js rewrites target localhost, and production frontend hosting/routing is undecided.
- A Next.js Cloudflare adapter has not been selected or compatibility-tested. Do not assume Worker deployment of the Next.js application.
- Production D1/R2 resources, secret management, DNS/domain, monitoring, retention, and backup/recovery operations are not established by this repository documentation alone.

## Verification boundaries

- Automated API tests do not establish browser-level functionality or every API contract.
- No manual functional test execution is claimed by this documentation update.
- No production deployment, remote migration, DNS change, paid-service activation, security penetration test, or load/traffic test was performed.
- Current docs do not certify legal/privacy compliance; obtain owner review of consent, retention, and participant-data handling.

Resolve each applicable issue, add focused tests, and re-run [MANUAL_TESTING_PHASE_3.md](./MANUAL_TESTING_PHASE_3.md) before production. See [PHASE_3_AUDIT.md](./PHASE_3_AUDIT.md) for the audit summary.
