# API documentation

All APIs use JSON unless otherwise stated. Success responses use:

```json
{ "ok": true, "data": {} }
```

Errors use:

```json
{ "ok": false, "error": { "code": "ERROR_CODE", "message": "Human-readable message" } }
```

## Public endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | API liveness |
| GET | `/api/public/registration-settings` | Public registration status |
| GET | `/api/public/registration-form` | Active form fields |
| POST | `/api/public/test-registration` | Test participant registration |

## Authentication

Better Auth routes are mounted under `/api/auth/*`. Session cookies are used for protected API routes.

## Admin endpoints

`GET /api/admin/dashboard`, `GET /api/admin/participants`, `GET /api/admin/participants/:id`, `GET /api/admin/participants/export`, `GET /api/admin/events`, `POST /api/admin/events`, `PATCH /api/admin/events/:id`, `POST /api/admin/events/:id/archive`, `GET /api/admin/packages`, `POST /api/admin/packages`, `PATCH /api/admin/packages/:id`, `GET /api/admin/qr-accounts`, `POST /api/admin/qr-accounts/:id/versions`, `GET /api/admin/qr-accounts/:id/history`, `GET /api/admin/activity`, `PATCH /api/admin/registration-settings`, and `PATCH /api/admin/profile/password`.

Admins may replace existing QR versions but may not create QR accounts.

## Superuser endpoints

`GET /api/su/dashboard`, `GET /api/su/staff`, `POST /api/su/staff`, `PATCH /api/su/staff/:id`, `GET /api/su/settings`, `PATCH /api/su/settings`, `GET /api/su/registration`, `PATCH /api/su/registration`, `POST /api/su/qr-accounts`, `PATCH /api/su/qr-accounts/:id`, `POST /api/su/security/payment-password`, and `GET /api/su/audit`.

## Role and permission matrix

| Capability | SUPERUSER | ADMIN | VIEWER |
|---|---|---:|---:|
| Dashboard | Yes | Yes | No by default |
| View participants | Yes | By permission | By permission |
| Export participants | Yes | By permission | No by default |
| Manage events/packages | Yes | By permission | No |
| View QR and history | Yes | By permission | Read-only |
| Replace QR image | Yes | By permission | No |
| Create/edit QR accounts | Yes | No | No |
| Change verification password | Yes | No | No |
| Change own login password | Yes | Yes | Yes |
| Manage staff/system settings | Yes | No | No |

Every protected route performs server-side role and permission checks.
