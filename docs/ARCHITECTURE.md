# Architecture

## Components

- `apps/web`: Next.js participant storefront and staff routes/components.
- `apps/api`: Hono API running on Cloudflare Workers, with Better Auth and server-side validation.
- `packages/contracts`: shared Zod schemas and inferred TypeScript types.
- D1: SQLite-compatible application data. Migration history is in `apps/api/migrations/`.
- R2: QR images and uploaded payment-proof objects through the `QR_BUCKET` binding.

The local Next.js rewrite sends `/api/*` requests to the API at `http://localhost:8787`. In production, the frontend hosting/runtime must be selected independently after verifying the current Next.js version's Cloudflare capabilities. Do not select or install an adapter by assumption.

## Request and data flow

1. The browser requests public catalogue/form data or authenticates with the participant/staff flow.
2. The API validates request bodies and applies business rules. It calculates order prices and uses D1 as the source of truth.
3. D1 stores participants, event/package data, order items, reservations, entitlements, registrations, payment submissions/reviews, staff profiles, and audit records.
4. R2 stores QR/proof objects; D1 stores object keys and version metadata.
5. Staff API authorization uses Better Auth sessions plus the active staff profile, role, and permission checks. Participant routes use participant access credentials.

## Replaceable participant frontend boundary

A replacement participant UI should implement the API contract documented in [PARTICIPANT_FRONTEND.md](./PARTICIPANT_FRONTEND.md). It should not move pricing, capacity, entitlement, registration activation, or payment-review rules into the browser. Preserve API semantics, database schema, staff dashboards, and auth rules wherever possible. Treat API/schema changes as separately reviewed backend changes.

## Data integrity

- Apply new schema changes as additive Drizzle migrations. Never reset a database containing participant data.
- D1 constraints, indexes, transactions/batches, and migration triggers enforce identity, order, and capacity invariants.
- Order totals are calculated server-side and price snapshots retain the calculation inputs.
- Audit events are written for sensitive operations and exports.

See [database.md](./database.md), [API.md](./API.md), and [SECURITY.md](./SECURITY.md).
