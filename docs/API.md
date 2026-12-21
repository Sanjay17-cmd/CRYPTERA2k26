# API reference

The API is implemented in `apps/api/src/index.ts`; shared input/output schemas are in `packages/contracts/src/index.ts`. This is a route inventory, not a guarantee that every Next.js page is integrated with every route. API behavior and payload shapes must be checked against the source and shared schemas when changing a client.

## Response format

JSON endpoints generally return:

```json
{ "ok": true, "data": {} }
```

Errors generally return:

```json
{ "ok": false, "error": { "code": "ERROR_CODE", "message": "Human-readable message" } }
```

The API also returns binary image responses for QR reads and CSV/XLSX downloads for exports.

## Public and participant endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/health` | None | Liveness |
| GET | `/api/public/registration-settings` | None | Registration window/state |
| GET | `/api/public/registration-form` | None | Active form version and fields |
| POST | `/api/public/register` | None | Participant registration (aliases: `/test-registration`, `/registration`) |
| GET | `/api/public/events`, `/api/public/events/:id` | None | Event catalogue and detail |
| GET | `/api/public/packages`, `/api/public/packages/:id` | None | Package catalogue and detail |
| POST | `/api/public/email-verification/request` | None | Request a registration/access code |
| POST | `/api/public/email-verification/verify` | None | Verify code; ACCESS can issue participant access |
| POST | `/api/public/participant-access` | None | Legacy/direct access-code request route |
| GET | `/api/public/participant/me` | Participant | Current participant summary |
| GET | `/api/public/participant/history` | Participant | Participant orders, registrations, payment states |
| POST | `/api/public/orders/preview` | Participant | Calculate selected items |
| POST | `/api/public/orders` | Participant | Create order (alias: `/checkout`) |
| GET | `/api/public/orders/:id` | Participant | Read an owned order and its items |
| POST | `/api/public/orders/:id/free-confirm` | Participant | Confirm a zero-total order |
| GET | `/api/public/active-qr` | None | Active payment account/version metadata |
| GET | `/api/public/qr/:versionId` | None | Active QR image from R2 |
| POST | `/api/public/payment-proof` | Participant | Upload PNG/JPEG/WebP proof (5 MB maximum) |
| POST | `/api/public/payment-submissions` | Participant | Submit UPI transaction details (alias: `/payments`) |

Participant-protected routes accept the participant session cookie or bearer token. Access tokens expire; do not treat an ID from browser storage as authentication. See [PARTICIPANT_FRONTEND.md](./PARTICIPANT_FRONTEND.md).

## Staff authentication

Better Auth routes are mounted under `/api/auth/*`. Staff APIs require an authenticated Better Auth session and active staff profile; handlers enforce role and permission checks server-side. The frontend is served locally on port 3000 and the API on 8787; Next.js rewrites `/api/*` to the local API.

## Admin endpoints

- Dashboard and participant data: `GET /api/admin/dashboard`, `GET /api/admin/participants`, `GET /api/admin/participants/:id`, `GET /api/admin/participants/export`.
- Events: `GET/POST /api/admin/events`, `PATCH /api/admin/events/:id`, `POST /api/admin/events/:id/archive`.
- Packages: `GET/POST /api/admin/packages`, `PATCH /api/admin/packages/:id`.
- QR: `GET /api/admin/qr-accounts`, `POST /api/admin/qr-accounts/:id/versions/upload`, `POST /api/admin/qr-accounts/:id/versions`, `GET /api/admin/qr-accounts/:id/history`.
- Payments: `GET /api/admin/payments`, `POST /api/admin/payments/:id/claim`, `POST /api/admin/payments/:id/release`, `POST /api/admin/payments/:id/reject`, `POST /api/admin/payments/:id/verify`.
- Reports and operations: `GET /api/admin/reports/export` (alias `/exports`), `GET /api/admin/email-responses`, `GET /api/admin/email-responses/export`, `POST /api/admin/email-responses/mark-sent`, `GET /api/admin/activity`, `PATCH /api/admin/registration-settings`, `PATCH /api/admin/profile/password`.

Admins can replace versions on an existing QR account but cannot create accounts.

## Superuser endpoints

- `GET /api/su/dashboard`
- `GET/POST /api/su/staff`, `PATCH /api/su/staff/:id`
- `GET/PATCH /api/su/settings`
- `GET/PATCH /api/su/registration`
- `POST /api/su/qr-accounts`, `PATCH /api/su/qr-accounts/:id`
- `POST /api/su/security/payment-password`
- `POST /api/su/payments/:id/resolve`
- `PATCH /api/su/participants/:id/correct`
- `GET /api/su/audit`

## Core request shapes

Registration requires the participant profile fields, `formVersionId`, and `privacyConsent: true`; inspect `participantCreateSchema` for validation. Order selection uses participant identity plus event/package selections and an idempotency key. The shared UI schema accepts an `items` array; the current API handler also accepts it and converts it to event/package IDs. Payment submission includes order ID, normalized transaction reference, reported amount in paise, payment timestamp, and QR account/version IDs.

Prices are in integer paise. Never trust a client-supplied price; the server calculates prices from current event/package records.

## Role and permission outline

| Capability | SUPERUSER | ADMIN | VIEWER |
|---|---|---|---|
| Dashboard | Yes | Yes | By permission |
| View participants / export | Yes | By permission | By permission / restricted |
| Manage events and packages | Yes | By permission | No |
| View QR and history | Yes | By permission | Read-only |
| Replace QR version | Yes | By permission | No |
| Create QR accounts / change payment verification password | Yes | No | No |
| Manage staff and system settings | Yes | No | No |

Confirm each operation's exact permission in the corresponding handler and RBAC definitions. This summary does not replace server-side authorization.
