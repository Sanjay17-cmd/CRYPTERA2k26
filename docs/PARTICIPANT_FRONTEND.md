# Participant frontend and API contract

This document defines the boundary a temporary or replacement participant UI should follow. The API and database remain authoritative; this document does not claim that every current page is fully integrated. Shared input schemas live in `packages/contracts/src/index.ts`; routes are implemented in `apps/api/src/index.ts`.

## Pages currently present

| Route | Purpose |
|---|---|
| `/` | Storefront landing page |
| `/register`, `/register-test` | Participant registration |
| `/events`, `/packages` | Catalogue browsing |
| `/cart`, `/checkout` | Local selection/cart and order flow |
| `/payment` | UPI details and payment submission |
| `/registration-success` | Completion/confirmation view |
| `/my-registration` | Participant access/history entry point |

These are pages present in the repository, not a statement that all flows pass. Current mismatches are listed in [KNOWN_LIMITATIONS.md](./KNOWN_LIMITATIONS.md).

## Contract sequence

1. **Load registration state and form.** `GET /api/public/registration-settings` and `GET /api/public/registration-form`. Use the returned active form version and fields; do not hard-code a form ID.
2. **Register.** `POST /api/public/register` with the fields in `participantCreateSchema`, `formVersionId` returned by the form endpoint, and `privacyConsent: true`. Validate field formats on the server. A successful response includes participant ID/Cryptera ID and establishes participant access.
3. **Browse.** `GET /api/public/events`, `/api/public/events/:id`, `/api/public/packages`, and `/api/public/packages/:id`. Treat server availability/prices as authoritative; package contents and capacity availability should be displayed only when the API returns them.
4. **Preview selection.** `POST /api/public/orders/preview` with an authenticated participant and the current event/package selection. Display returned totals in paise converted to currency only for presentation.
5. **Create order.** Submit a non-empty selection and unique idempotency key to `POST /api/public/orders`. Do not send trusted prices. Read the resulting order ID/status from the API and use participant-authorized order reads.
6. **Payment.** Read `GET /api/public/active-qr`, render its `activeVersion.imageUrl` as an image, and preserve the QR account/version IDs used. If proof upload is offered, upload through `POST /api/public/payment-proof` and submit the returned object key only with its owning order.
7. **Submit payment.** `POST /api/public/payment-submissions` with order ID, UTR/transaction reference, amount in integer paise, ISO timestamp, and QR account/version IDs. A submission is pending review, not proof of confirmed registration.
8. **Track status.** Use participant-authenticated `GET /api/public/participant/me` and `/api/public/participant/history`. Never expose another participant's order/history.
9. **Free order.** For a zero-total order, use `POST /api/public/orders/:id/free-confirm`; display confirmation only after the server response confirms it.

## Authentication and browser state

The participant flow has an expiring access token and an `HttpOnly` cookie. When using bearer auth, send the token in the `Authorization: Bearer ...` header; do not put credentials in URL query strings. The current helper stores participant/cart state in browser storage, so treat it as UI convenience only and recover authoritative state from the API.

## Contract rules for a replacement

- Keep API route semantics and shared schema validation aligned. Update API, contracts, and clients together when a change is required.
- Never calculate final prices, approve payments, assign entitlements, or activate registration only in the client.
- Make retries safe with idempotency and show server errors instead of success-shaped fallbacks.
- Keep admin/Superuser dashboards, staff authentication, and backend business logic independent of participant components.
- Add contract/integration tests for any changed request/response shapes.

The current checkout request body and dynamic payment route are aligned with the order handler. The dynamic payment page still displays the QR object's key instead of rendering the QR image; fix and browser-test that display before using payment as a passing acceptance result.
