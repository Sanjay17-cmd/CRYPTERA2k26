# Phase 3 project audit

## Scope and result

This is a documentation-oriented audit of the repository's participant journey, API, database migrations, staff interfaces, local setup, and deployment configuration. It does not certify end-to-end behavior. The API implementation and participant pages were inspected; automated checks are reported separately in the delivery report.

The repository contains a Hono API for Cloudflare Workers, a Next.js application, shared Zod contracts, D1 migrations, and local API tests. There is substantial backend functionality for registration, events/packages, orders, UPI payment submissions, payment review, reports, staff permissions, audit logs, and participant access. The current participant flow is not yet a reliable end-to-end storefront, and the staff dashboards should not be described as fully integrated without browser verification.

## Implemented backend capabilities

- Public registration settings/form, event and package listings/details.
- Participant registration with validation, duplicate-email protection, atomic Cryptera ID allocation, and a participant session token.
- Email verification request/verify endpoints, participant access, profile, and history endpoints.
- Order preview/create, idempotency, price snapshots, capacity reservations, and entitlement/registration records.
- Active QR metadata and R2 object reads; QR version upload/replacement endpoints and payment-proof upload.
- Payment submission with normalized UTR duplicate checks, admin claim/release/reject/verify routes, and Superuser resolution.
- Staff-protected APIs for participant lists/exports, events/packages, QR metadata, registration controls, payment reviews, reports, manual email-response tracking, and audit records.
- Better Auth staff sessions, role/permission checks, schema migrations, and local Wrangler D1/R2 bindings.

The existence of a route is not proof that its browser workflow is connected or correct.

## Findings that block end-to-end acceptance

| Priority | Finding | Evidence / impact |
|---|---|---|
| High | Registration page submits a hard-coded form version. | `apps/web/app/register/page.tsx` sends `form-version-1`; `participantCreateSchema` requires a UUID, and the endpoint additionally requires equality with the active D1 form version. A successful registration through this page is therefore not established. |
| High | Payment QR is not rendered as an image. | The checkout destination `/payment/:orderId` has a dynamic page that reads the owned order and active QR, but it displays the R2 object key rather than rendering the active QR image. A separate legacy `/payment` page also contains an order request without an ID; the normal checkout destination is the dynamic route. |
| High | Staff dashboards are not proven live. | Existing audit evidence identifies static/mock dashboard views and nonfunctional authentication controls in parts of the Next.js staff UI. Verify each page against its protected APIs before production. |
| High | Payment page is not fully integrated. | It requests `/api/public/orders` without the required order ID, does not render the QR object as an image, and its behavior must be checked against participant token/session requirements. |
| Medium | Email delivery is not configured. | Verification endpoints expose `devCode` only in development; there is no configured production email delivery provider. Production access/verification email cannot be claimed. |
| Medium | Event capacity fields may not persist from the admin UI. | The shared event schema includes Phase 2 capacity values; verify create/edit handlers and database values end-to-end before relying on capacity controls. |
| Medium | Next.js hosting target is undecided. | The API has Wrangler Worker configuration; no Next.js Cloudflare adapter has been selected or verified. Keep the frontend hosting choice separate and inspect compatibility before deployment. |
| Medium | Production resources and credentials are placeholders. | D1 IDs and R2 names/IDs are placeholders in Wrangler configuration. No remote resources, DNS, production settings, or paid services were changed. |

## Current interface/API overview

The API currently has participant access and history endpoints; they should not be called missing. These include email verification request/verify, `/api/public/participant/me`, and `/api/public/participant/history`. Order preview/create and order reads, payment submission, and free confirmation use participant authentication in the current API. The frontend still needs a complete verified flow through those routes.

The checkout request body and current order handler both support an `items` selection. The dynamic payment route reads the order by its ID; render the QR image and verify the full authenticated browser flow before treating payment as passing.

The public active-QR endpoint returns QR account metadata and an `activeVersion` containing an image URL; `/api/public/qr/:versionId` reads an active object from R2. The dynamic payment page uses the active QR metadata but displays the object key as text rather than rendering the image.

For route-level details, see [API.md](./API.md). For the replacement UI contract, see [PARTICIPANT_FRONTEND.md](./PARTICIPANT_FRONTEND.md). Known gaps are tracked in [KNOWN_LIMITATIONS.md](./KNOWN_LIMITATIONS.md).

## Preservation and deployment boundaries

- Preserve existing Phase 1/2 tables and migration history. Do not reset D1 or erase participant records.
- Add future schema changes through new Drizzle migrations.
- Keep order pricing, capacity, entitlement, registration, and payment decisions server-side.
- Do not deploy, run remote migrations, activate paid services, or change DNS without explicit approval.
- Do not represent documentation or automated checks as successful manual functional testing.
