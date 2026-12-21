# Database schema

The local database is Cloudflare D1 (SQLite). `apps/api/migrations/0001_initial.sql` creates the initial tables and `apps/api/migrations/0002_phase1_indexes.sql` adds performance indexes.

## Core relationships

- `staff_profiles.user_id` belongs to Better Auth `user`.
- `participants.form_version_id` belongs to `registration_form_versions`.
- `events.category_id` belongs to `event_categories`.
- `event_price_versions.event_id` belongs to `events`.
- `packages` contain event items through `package_versions` and `package_version_items`.
- `orders.participant_id` belongs to `participants`.
- `registrations` join participants to events and are unique per participant/event pair.
- `payment_submissions.order_id` belongs to `orders`; reviews belong to submissions.
- `qr_versions.qr_account_id` belongs to `qr_accounts`; versions retain prior-object references.
- `audit_logs.actor_id` references staff users but is append-only from application code.

## Important indexes

Indexes cover participant IDs and normalized emails, institutions and departments, event category/status, package status, order/registration IDs, transaction references, payment status, and audit actor/time.

## Registration identifiers

Cryptera IDs use an atomic `UPDATE ... RETURNING` operation on `cryptera_id_sequences`. This avoids `MAX(id)+1` races. `participants.cryptera_id` and `participants.normalized_email` are database-unique.

## Versioning and concurrency

Events, packages, and QR replacements expose versions or timestamps. Mutations compare `expectedUpdatedAt` or the latest QR version and return `409 CONCURRENT_MODIFICATION` on stale edits.
