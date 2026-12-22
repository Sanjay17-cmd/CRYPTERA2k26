# Cryptera 2K26 manual testing checklist

This is a test plan, not a claim that the features have passed. Use only the local Worker/D1/R2 environment, synthetic participant details, and fake UPI references. Never make a payment or use production accounts. Record `PASS`, `FAIL`, `BLOCKED`, or `NOT TESTED`, the date, browser, evidence and issue for each item.

## Before starting

- [ ] Follow [LOCAL_DEVELOPMENT_GUIDE.md](./LOCAL_DEVELOPMENT_GUIDE.md); confirm the web URL is `http://localhost:3000` and API health is `http://localhost:8787/api/health`.
- [ ] Back up local D1 and Wrangler state using [LOCAL_BACKUP_RESTORE.md](./LOCAL_BACKUP_RESTORE.md).
- [ ] Apply pending migrations. Migration 0008 is now available and normalizes legacy form IDs to UUIDs.
- [ ] Run `npm run db:bootstrap:local` against an empty local auth database and read credentials from `apps/api/.local-credentials.txt`. No events or packages are created.
- [ ] Seed reference configuration once if this is a fresh local DB. The seed does not create users, participants, events or packages; running it can reopen registration.
- [ ] Provide synthetic event/package/QR records through implemented APIs before exercising checkout.
- [ ] Keep DevTools Network open. Record status/error, but redact cookies, passwords, secrets, real personal data and payment identifiers.
- [ ] Confirm `/api/public/registration-form` returns the UUID `00000000-0000-4000-8000-000000000001`; the registration page now submits that active form ID.
- [ ] Admin/Superuser dashboards, QR image rendering, payment screenshot upload UI, and participant history display have known integration gaps. API-level behavior and browser UI behavior are separate test results.

## A. Authentication

- [ ] Superuser login: use local bootstrap credentials at `/su/login`. **Expected:** authenticated session and Superuser-only API access.
- [ ] Admin login: use local bootstrap credentials at `/admin/login`. **Expected:** authenticated session; Superuser-only APIs remain forbidden.
- [ ] Logout: sign out, then request an authorized endpoint again. **Expected:** session removed and endpoint returns 401. **Current status:** no wired login/logout UI found.
- [ ] Invalid password: submit a wrong password via the authentication workflow. **Expected:** clear failure, no session. Do not test by exposing passwords in a URL or command history.
- [ ] Session expiry: use an expired/revoked local session. **Expected:** protected API returns 401 and no protected data.
- [ ] Unauthorized route access: request protected Admin/Superuser APIs with no session. **Expected:** 401.
- [ ] Admin attempting Superuser functions: try a Superuser-only API as Admin. **Expected:** 403; no state change.

## B. Superuser

- [ ] Add Admin: through a functioning Superuser session call the staff-management workflow. **Expected:** a Better Auth user, active `staff_profiles` row with role `ADMIN`, and audit entry. The API endpoint exists; current dashboard UI is not wired.
- [ ] Remove/deactivate Admin: deactivate a local Admin. **Expected:** profile inactive, user banned/blocked, subsequent protected access denied.
- [ ] Change permissions: change a role permission or override. **Expected:** the permission change persists and is enforced server-side. Do not infer this from a changed UI label.
- [ ] Change registration opening and closing dates. **Expected:** `registration_control` values persist; public settings and server-side registration checks reflect the configured window.
- [ ] Change shared payment-verification password. **Expected:** only a hash is stored; correct password permits eligible verification and wrong password does not.
- [ ] Add QR account. **Expected:** `qr_accounts` row and, after upload, an R2 object plus `qr_versions` row.
- [ ] Replace QR. **Expected:** a new version/key is stored and the prior version remains available as history.
- [ ] Check QR change history. **Expected:** chronological versions, changer and reason match `qr_versions`.
- [ ] Change dynamic registration questions. **Expected:** a new/published form version and fields are persisted and the public form serves that active UUID. Current registration page hard-codes an incompatible form ID; mark actual registration submission blocked.

## C. Participant registration

- [ ] Register a new participant with synthetic name/email/mobile/college/course/department/year and consent. **Expected:** one participant with unique Cryptera ID and the active UUID form version returned by the API.
- [ ] Verify Cryptera ID appears in success response and `participants.cryptera_id`.
- [ ] Check duplicate email with normalized casing/whitespace. **Expected:** conflict and no second participant.
- [ ] Check mobile number validation with valid and invalid formats. **Expected:** invalid input rejected and no participant row.
- [ ] Check college and department fields. **Expected:** values saved to institution/degree/department columns.
- [ ] Check dynamic questions. **Expected:** submitted custom answers match active form fields in `custom_answers_json`.
- [ ] Check registration closing time and before-opening time. **Expected:** server rejects closed/out-of-window registrations even if browser validation is bypassed.
- [ ] Verify participant data is saved in D1 using queries in [DATABASE_INSPECTION_GUIDE.md](./DATABASE_INSPECTION_GUIDE.md).

## D. Events

- [ ] Add an event with a local category and valid synthetic details. **Expected:** row in `events` and initial price version in `event_price_versions`.
- [ ] Edit event details. **Expected:** latest values persist and audit history identifies the change.
- [ ] Change price. **Expected:** new `event_price_versions` row; existing order price snapshots do not change.
- [ ] Change capacity. **Expected:** value persists; capacity constraints are enforced.
- [ ] Close an event. **Expected:** it is not offered for new purchase.
- [ ] Reopen an event. **Expected:** it appears as available if capacity and registration rules permit.
- [ ] Delete or archive an event. **Expected:** archival prevents future purchase without breaking historical order/registration references. API provides an archive route; use archive rather than destructive SQL.
- [ ] Verify participant event catalogue updates at `/events` and compare it with `GET /api/public/events`. **Current limitation:** UI integration/availability data should be verified against API.

## E. Packages

- [ ] Create a package with a unique name/slug. **Expected:** `packages` row and initial `package_versions` row.
- [ ] Add events to the package. **Expected:** `package_version_items` links to the intended events.
- [ ] Change package price. **Expected:** a new package version; existing orders retain their price snapshot.
- [ ] Change discount or price relative to included event prices. **Expected:** server-calculated package total is correct; do not trust browser values.
- [ ] Remove an event. **Expected:** the current package version no longer contains it; historical versions remain intact.
- [ ] Test package purchase using a registered synthetic participant. **Expected:** order and package item/entitlements are consistent.
- [ ] Test duplicate event entitlement prevention by selecting an event plus a package containing that event. **Expected:** server rejects duplicate entitlement or safely guarantees one event entitlement and no double charge.

## F. Cart and orders

- [ ] Select individual events. **Expected:** only selected event IDs are previewed.
- [ ] Select packages. **Expected:** selected package IDs and included events are previewed.
- [ ] Test mixed selections. **Expected:** all valid selections are represented once.
- [ ] Verify backend price calculation with `POST /api/public/orders/preview`; tampered client price values must not affect total.
- [ ] Create an order. **Expected:** one `orders` row and related `order_items` with integer paise and price-version snapshots.
- [ ] Refresh the page after order creation. **Expected:** order remains in D1; refresh does not create another order.
- [ ] Test repeated checkout clicks and retry with the same idempotency key. **Expected:** no duplicate order for a retry; different explicit checkout attempts behave according to API contract.
- [ ] Verify no duplicate orders, duplicate registrations, or duplicate entitlements in D1.
- [ ] Browser registration stores a participant locally only after a successful form submission; after the UUID fix, verify validation and persistence with a unique synthetic participant.

## G. QR payment

- [ ] Display the active QR. **Expected:** current account label and actual QR image load from local R2. **Current blocker:** the payment page renders the object key as text instead of rendering the image.
- [ ] Replace QR with a synthetic image. **Expected:** new `qr_versions` history entry and local R2 object.
- [ ] Verify old orders retain their historical QR account/version reference after QR replacement.
- [ ] Submit a dummy UPI transaction reference and matching amount/date for a local order. **Expected:** a pending `payment_submissions` record; use a clearly fake reference, never a real UTR.
- [ ] Upload a synthetic screenshot. **Expected:** object in local R2 and object key in payment record. **Current blocker:** the participant page accepts a key string but does not itself upload the file.
- [ ] Test duplicate transaction references, including normalized variants. **Expected:** duplicate rejected; no second valid payment submission.
- [ ] Test incorrect amounts. **Expected:** amount mismatch is visible to reviewers and cannot be auto-approved.
- [ ] Test rejected payment resubmission. **Expected:** state transitions follow API rules, retaining review history and preventing duplicate approval.

## H. Admin payment verification

- [ ] View pending payments. **Expected:** authorized Admin sees pending submissions only; unauthorized users receive 401/403.
- [ ] Claim a payment. **Expected:** active claim saved and review screen identifies the claimant.
- [ ] Check who is reviewing it. **Expected:** reviewer name/ID matches the active claim.
- [ ] Enter correct shared verification password. **Expected:** authorized decision proceeds and writes a review record.
- [ ] Enter incorrect password. **Expected:** no approval/rejection; attempt/lockout policy is enforced.
- [ ] Verify payment. **Expected:** `payment_reviews` decision/timestamp/reviewer saved; order and registration status transition exactly once.
- [ ] Reject payment with a reason. **Expected:** rejected status and reason retained; registration remains unconfirmed.
- [ ] Check reviewer name and verification timestamp against `payment_reviews`.
- [ ] Check duplicate approval prevention by retrying the same decision. **Expected:** no second approval/activation or duplicate review side effect.
- [ ] Check registration activation. **Expected:** only a valid approved payment activates intended registrations.
- [ ] Admin login is wired; verify dashboard values and controls against the live API because some dashboard presentation remains mock content.

## I. Reports and exports

- [ ] Export all participants with synthetic data. **Expected:** only permitted fields; an export log is written.
- [ ] Export selected columns. **Expected:** only selected columns are present.
- [ ] Export event-wise participants. **Expected:** rows match that event's registrations.
- [ ] Export package-wise participants. **Expected:** rows match the package/entitlement rules.
- [ ] Export verified payments. **Expected:** verified records only.
- [ ] Export pending payments. **Expected:** pending records only.
- [ ] Export CSV. **Expected:** valid headers, correctly escaped values, no formula execution from untrusted cells.
- [ ] Export XLSX. **Expected:** opens in spreadsheet software; values and formatting are readable.
- [ ] Check downloaded file contents against D1 using synthetic data.
- [ ] Verify exporting does **not** mark participants' emails as sent. Download alone should create no SENT response state.
- [ ] Current report APIs exist; verify the UI actually calls them rather than showing mock data.

## J. Manual email response

- [ ] Filter unresponded participants. **Expected:** only eligible unresponded records.
- [ ] Select 50 participants; repeat with 100 if that many synthetic records are available. **Expected:** selection and batch size are correct.
- [ ] Export the selected email addresses. **Expected:** file matches the selection and does not change response status.
- [ ] Mark selected participants as `SENT`. **Expected:** status and batch detail persist.
- [ ] Verify who marked them sent and the timestamps in response history/audit tables.
- [ ] Download without marking sent, then refresh. **Expected:** status stays unchanged.
- [ ] This is manual response tracking, not email delivery; no email is automatically sent.

## K. Database integrity

After important operations, query the tables below with the commands in [DATABASE_INSPECTION_GUIDE.md](./DATABASE_INSPECTION_GUIDE.md):

- [ ] Participants: `participants` (IDs, Cryptera IDs, normalized email, form version).
- [ ] Cryptera ID sequence: `cryptera_id_sequences`; IDs should be unique and sequence should advance.
- [ ] Events and price history: `events`, `event_price_versions`.
- [ ] Packages and price/event history: `packages`, `package_versions`, `package_version_items`.
- [ ] Orders and item snapshots: `orders`, `order_items`.
- [ ] Payment submissions and reviews: `payment_submissions`, `payment_reviews`, `payment_review_claims`.
- [ ] QR history and object keys: `qr_accounts`, `qr_versions`; verify each expected object can be read from local R2.
- [ ] Registration records and entitlements: `registrations`, `order_item_entitlements`, `capacity_reservations`.
- [ ] Audit logs: `audit_logs`; actor, action, entity and timestamp should match the operation.
- [ ] Email response state/history: `email_response_states`, `email_response_logs`, `response_batches`, `response_batch_items`.
- [ ] Check uniqueness/duplicates: Cryptera IDs, normalized participant email, normalized transaction reference, participant/event registration, and order entitlements.
- [ ] Compare table counts before/after each operation; investigate missing parent rows, orphaned records, unexpected duplicates, or status mismatches.

## L. Mobile testing

Use browser DevTools device emulation; test Android-sized, iPhone-sized, small-screen and tablet viewports.

- [ ] Registration form: fields, validation errors, consent and submit control.
- [ ] Event cards and event detail: readable text, usable buttons, no clipped price/status.
- [ ] Checkout/cart: mixed rows, totals, remove controls, repeated-click protection.
- [ ] QR payment: image, account info, amount and form. QR image rendering is a known blocker.
- [ ] Admin tables: readable columns, horizontal scrolling or responsive layout, usable controls. Admin views currently have integration gaps.
- [ ] Check for horizontal overflow, clipped labels, inaccessible focus order, touch targets too small to use, and error messages off-screen.
- [ ] Record viewport dimensions, browser, screenshots with synthetic data only, and any issue.

## Completion

- [ ] Mark each scenario `PASS`, `FAIL`, `BLOCKED`, or `NOT TESTED`; do not label a blocked UI flow as passing because its API exists.
- [ ] Attach sanitized evidence and file an issue for each failure/blocker.
- [ ] Restore any changed registration dates, permissions, QR configuration and prices after testing.
- [ ] Keep the backup until the test results are reviewed.
