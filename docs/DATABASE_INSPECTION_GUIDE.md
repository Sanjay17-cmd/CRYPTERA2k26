# Cryptera 2K26 database and local storage inspection

All commands in this guide inspect the **local** Wrangler database. Run them from the repository root unless a command first changes directory to `apps\api`. Do not add `--remote`.

## Exact local D1 database file

The checked-out repository contains this local D1 SQLite file:

```text
apps\api\.wrangler\state\v3\d1\miniflare-D1DatabaseObject\7caf5aaa2165e2da783c81338941511ecb6bad77110bc41ae337ef1b0c2bad9d.sqlite
```

Its absolute path on this machine is:

```text
C:\Users\sanja\Downloads\D\Projects\Clg Pro\Cryptera2k27\t3\backend\apps\api\.wrangler\state\v3\d1\miniflare-D1DatabaseObject\7caf5aaa2165e2da783c81338941511ecb6bad77110bc41ae337ef1b0c2bad9d.sqlite
```

This was found on disk and verified by querying its tables with Wrangler. There are also `-wal` and `-shm` sidecar files; while Wrangler is running, recent SQLite changes may still be in the WAL. Do not copy or edit only the `.sqlite` file while a server is running.

`apps/api/wrangler.toml` identifies the database:

| Setting | Value |
| --- | --- |
| Wrangler config | `apps/api/wrangler.toml` |
| D1 name (`database_name`) | `cryptera-db` |
| Worker binding (`binding`) | `DB` |
| Migrations directory | `apps/api/migrations` |
| Local persistence root | `apps/api/.wrangler/state/v3` |
| Configured `database_id` | `replace-with-local-d1-id` (a placeholder; acceptable for local development, not remote deployment) |

The hashed filename is Wrangler/Miniflare-managed. Do not rename it or rely on its hash remaining stable after changing Wrangler configuration/version. Use Wrangler's database name for normal inspection.

## Query D1 using Wrangler (recommended)

From the repository root:

```powershell
Set-Location apps\api
npx wrangler d1 execute cryptera-db --local --command "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name;"
```

Expected: JSON with `success: true` and table names. The verified local database has application tables including `participants`, `events`, `packages`, `orders`, `order_items`, `payment_submissions`, `payment_reviews`, `qr_accounts`, `qr_versions`, `registration_control`, `audit_logs`, and Better Auth tables such as `user`, `session`, and `account`.

Count the key records:

```powershell
npx wrangler d1 execute cryptera-db --local --command "SELECT COUNT(*) AS participants FROM participants;"
npx wrangler d1 execute cryptera-db --local --command "SELECT COUNT(*) AS events FROM events;"
npx wrangler d1 execute cryptera-db --local --command "SELECT COUNT(*) AS packages FROM packages;"
npx wrangler d1 execute cryptera-db --local --command "SELECT COUNT(*) AS orders FROM orders;"
npx wrangler d1 execute cryptera-db --local --command "SELECT COUNT(*) AS order_items FROM order_items;"
npx wrangler d1 execute cryptera-db --local --command "SELECT COUNT(*) AS payment_submissions FROM payment_submissions;"
npx wrangler d1 execute cryptera-db --local --command "SELECT COUNT(*) AS payment_reviews FROM payment_reviews;"
npx wrangler d1 execute cryptera-db --local --command "SELECT COUNT(*) AS staff_profiles FROM staff_profiles;"
```

Inspect important records. These queries can contain personal information; use only synthetic local data and do not paste unredacted results into tickets or chat.

```powershell
npx wrangler d1 execute cryptera-db --local --command "SELECT id, cryptera_id, full_name, normalized_email, created_at FROM participants ORDER BY created_at DESC LIMIT 20;"
npx wrangler d1 execute cryptera-db --local --command "SELECT id, name, slug, capacity, registration_status, archived FROM events ORDER BY created_at DESC LIMIT 20;"
npx wrangler d1 execute cryptera-db --local --command "SELECT id, name, slug, active FROM packages ORDER BY created_at DESC LIMIT 20;"
npx wrangler d1 execute cryptera-db --local --command "SELECT id, participant_id, status, subtotal_paise, total_paise, created_at FROM orders ORDER BY created_at DESC LIMIT 20;"
npx wrangler d1 execute cryptera-db --local --command "SELECT id, order_id, item_type, event_id, package_id, unit_price_paise FROM order_items ORDER BY created_at DESC LIMIT 50;"
npx wrangler d1 execute cryptera-db --local --command "SELECT id, order_id, transaction_reference_normalized, proof_object_key, status, submitted_at FROM payment_submissions ORDER BY created_at DESC LIMIT 20;"
npx wrangler d1 execute cryptera-db --local --command "SELECT id, payment_submission_id, reviewer_id, decision, reviewed_at FROM payment_reviews ORDER BY reviewed_at DESC LIMIT 20;"
npx wrangler d1 execute cryptera-db --local --command "SELECT id, account_id, display_label, active FROM qr_accounts ORDER BY created_at DESC;"
npx wrangler d1 execute cryptera-db --local --command "SELECT id, qr_account_id, version_number, r2_object_key, previous_version_id, active FROM qr_versions ORDER BY created_at DESC;"
npx wrangler d1 execute cryptera-db --local --command "SELECT id, action, entity_type, entity_id, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 50;"
npx wrangler d1 execute cryptera-db --local --command "SELECT participant_id, event_id, status, order_id, created_at FROM registrations ORDER BY created_at DESC LIMIT 50;"
npx wrangler d1 execute cryptera-db --local --command "SELECT participant_id, response_status, updated_at FROM email_response_states ORDER BY updated_at DESC LIMIT 50;"
```

The last email query assumes the current `email_response_states` columns and should be checked with `PRAGMA table_info(email_response_states);` if a schema version changes.

Check applied migrations:

```powershell
npx wrangler d1 migrations list cryptera-db --local
npx wrangler d1 execute cryptera-db --local --command "SELECT id, name, applied_at FROM d1_migrations ORDER BY id;"
```

The current local database has migrations 0001–0008 applied. Migration 0008 normalizes a legacy registration form ID to the UUID required by the API. Apply future pending migrations from the repository root with `npm run db:migrate:local`.

## Opening the SQLite file directly

Preferred: use the Wrangler queries above, which select the right local D1 even if the internal hashed filename changes.

To open the current SQLite file read-only in a VS Code SQLite extension:

1. Stop the API server with Ctrl+C so the SQLite WAL is no longer being written.
2. In VS Code, install/use a SQLite viewer extension you trust.
3. Open the exact `.sqlite` file path above and select **read-only** if the extension offers that option.
4. Browse the tables or run the same `SELECT` queries.
5. Close the database before restarting the Worker.

If you already have the SQLite CLI installed, check with `sqlite3 --version`, then:

```powershell
sqlite3 -readonly "apps\api\.wrangler\state\v3\d1\miniflare-D1DatabaseObject\7caf5aaa2165e2da783c81338941511ecb6bad77110bc41ae337ef1b0c2bad9d.sqlite" ".tables"
sqlite3 -readonly "apps\api\.wrangler\state\v3\d1\miniflare-D1DatabaseObject\7caf5aaa2165e2da783c81338941511ecb6bad77110bc41ae337ef1b0c2bad9d.sqlite" "SELECT id, cryptera_id, full_name FROM participants;"
```

SQLite CLI availability was not established during repository inspection. If `sqlite3` is not recognized, use Wrangler or VS Code; do not install a tool just to use Wrangler.

## How to confirm a write was saved

1. Record a table count before the operation.
2. Perform exactly one operation using synthetic data.
3. Query the relevant table and count again with Wrangler.
4. Check the returned record's ID, creation time, status and relationships. For an order, also inspect `order_items`; for a payment decision, inspect `payment_reviews` and `audit_logs`.
5. Refresh the browser and query once more. A success message alone is not proof of persistence.

The inspected local D1 currently has zero users, staff profiles, participants, events, packages, and orders. A schema being present does not mean these records exist.

## Local R2 storage and uploads

Configuration in `apps/api/wrangler.toml`:

| Setting | Value |
| --- | --- |
| R2 binding | `QR_BUCKET` |
| Local bucket name | `cryptera-qr-local` |
| Wrangler local persistence root | `apps/api/.wrangler/state/v3` |
| R2-specific local data directory | **Not present at inspection**; no local QR or payment-proof objects were found. |

Wrangler is configured to persist local bindings below `.wrangler/state/v3`. The root is real and exists; an R2-specific directory is created only after local R2 has been used. Do not claim a specific object filename or open/edit Miniflare's internal storage database as though it were a folder of image files. That internal representation is Wrangler-version-managed. The local bucket's human-readable configured name is `cryptera-qr-local`.

The API source has a QR read route `GET /api/public/qr/:versionId` and writes QR objects to `QR_BUCKET`. QR version rows store `r2_object_key` in `qr_versions`. Payment proof uploads are handled by `POST /api/public/payment-proof`; `payment_submissions.proof_object_key` records the resulting key. Use these application routes and D1 object keys to verify the object workflow. The current payment page does not upload a screenshot itself and displays the QR object key rather than rendering the image; mark browser-level upload/rendering tests as blocked until fixed.

For a complete local-storage backup that preserves R2 even if its internal folder is absent or changes, stop Wrangler and copy the entire `apps/api/.wrangler/state/v3` directory. See [LOCAL_BACKUP_RESTORE.md](./LOCAL_BACKUP_RESTORE.md).
