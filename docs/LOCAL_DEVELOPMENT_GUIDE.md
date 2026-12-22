# Cryptera 2K26 local development guide

This guide is based on the checked-in project configuration and the local state present when it was inspected. It is for local development only. Do not use production data, production secrets, real payments, or real participant details.

## What is installed and what is missing

| Requirement | Inspection result |
| --- | --- |
| Node.js | Installed: `v26.13.0`. Root `package.json` requires Node `>=20`. |
| npm | Installed: `11.20.0`. |
| Wrangler | Installed through the API workspace dependencies: `4.176.1`. |
| TypeScript | Installed in the workspaces: `5.9.3`. |
| Project dependencies | Present in root `node_modules`; `npm ls --depth=0` completed without missing dependencies. |
| D1 configuration | `apps/api/wrangler.toml` defines `DB`, database name `cryptera-db`, and `migrations`. The configured local D1 exists. Its configured ID is a placeholder, which is fine for local Wrangler. |
| R2 configuration | `apps/api/wrangler.toml` defines `QR_BUCKET`, bucket name `cryptera-qr-local`. The local persistence root exists, but an R2 object-storage directory does not yet exist. |
| Worker environment | `apps/api/.dev.vars` now exists with a generated local-only secret. The Worker validates `BETTER_AUTH_SECRET` (minimum 32 characters) and `BETTER_AUTH_URL`. |
| Local schema | Verified migrations 0001–0008 applied after setup. |
| Seed/test accounts | No users, staff profiles, participants, events, packages, or orders exist in the local D1 inspected. `seeds/seed.sql` creates categories, registration configuration and permissions; it does **not** create accounts, participants, events, or packages. |
| Authentication/UI | Admin and Superuser sign-in forms now authenticate and verify role access. Some dashboard content remains mock presentation data. |

### Create the private local Worker variables file

Run this once from the repository root in PowerShell. It creates a random local-only secret without printing it. `.dev.vars` is ignored by Git.

```powershell
$bytes = New-Object byte[] 48
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$secret = [Convert]::ToBase64String($bytes)
$rng.Dispose()
@(
  "ENVIRONMENT=development"
  "BETTER_AUTH_SECRET=$secret"
  "BETTER_AUTH_URL=http://localhost:8787"
) | Set-Content -LiteralPath apps\api\.dev.vars -Encoding ascii
Remove-Variable secret,bytes
```

Expected: `apps\api\.dev.vars` exists. Do not paste its contents into chat, screenshots, source files, or Git. If local authentication sessions need to be invalidated, generate a new secret with the same procedure.

### Apply migrations and initialize local reference data

This has already been done for the current local database. For a fresh checkout, run from the repository root:

```powershell
npm run db:migrate:local
npm run db:seed
```

Expected: Wrangler applies any pending migrations through `0008_normalize_registration_form_version_uuid.sql`, and the seed command completes successfully. The seed contains only reference/configuration data; no demo users, events, packages or participants are created.

Do not run `npm run db:seed` as a daily startup command: the seed updates registration configuration and can reopen registration. Migrations are needed only when there are new schema migration files to apply, not every time the servers start.

## Open and start the project

1. Open this repository root in VS Code:

   `C:\Users\sanja\Downloads\D\Projects\Clg Pro\Cryptera2k27\t3\backend`

2. Use **two PowerShell terminals**, both with the repository root as the current directory.

3. Terminal 1 — start the API Worker and its local D1/R2 bindings:

   ```powershell
   npm run dev:api
   ```

   Expected: Wrangler starts at `http://localhost:8787`. Leave this terminal running.

4. Terminal 2 — start the Next.js frontend:

   ```powershell
   npm run dev:web
   ```

   Expected: Next.js starts at `http://localhost:3000`. Leave this terminal running.

5. Open:
   - Frontend: `http://localhost:3000`
   - API status: `http://localhost:8787/`
   - Backend health check: `http://localhost:8787/api/health`
   - Participant registration page: `http://localhost:3000/register`
   - Admin login page: `http://localhost:3000/admin/login`
   - Superuser login page: `http://localhost:3000/su/login`

The health endpoint should return JSON containing `"ok":true` and `"status":"ok"`. Wrangler runs D1 locally because the API script is `wrangler dev --local --port 8787`. Local R2 is bound to the Worker; it does not require an online Cloudflare bucket. No uploaded local R2 objects were present at inspection.

Use the two workspace commands above on Windows. The root `npm run dev` script joins processes with `&`; do not rely on it to keep both servers running in Windows PowerShell.

### Stop and restart

- Stop each server with **Ctrl+C** in its own terminal.
- After closing VS Code, reopen the same repository root and repeat only the two `npm run dev:*` commands.
- Do not reapply migrations or reseed at every restart. Apply migrations when a new migration is added; seed only when deliberately initializing a fresh local database.

## Accounts and authentication status

The configuration seed creates no users, events, or packages. To create exactly one local Superuser and one local Admin with randomly generated passwords, first start the API and run this from the repository root:

```powershell
npm run db:bootstrap:local
```

The script refuses to run if any users or staff profiles already exist. It does not create events or packages. Generated credentials are saved in the Git-ignored file `apps/api/.local-credentials.txt`; read it locally and never commit or use those credentials outside local development.

Sign in at `/su/login` or `/admin/login`. The login form checks role access through the corresponding protected dashboard API before redirecting. A Superuser can create additional staff through the protected `POST /api/su/staff` API.

## Known blockers before end-to-end manual testing

- **Resolved form-version mismatch:** migration `0008_normalize_registration_form_version_uuid.sql` normalizes legacy `form-version-1` data to UUID `00000000-0000-4000-8000-000000000001`, and `/register` now loads the active form UUID from the API.
- Admin/Superuser login forms now authenticate and check role access. Parts of the dashboards still contain mock presentation data; verify each control against its API.
- No event/package catalogue is seeded by design. Add those records through authorized management APIs before testing orders and payments.
- **QR display/upload workflow incomplete:** The payment page displays the QR object's key as text instead of rendering the image; the payment screenshot form accepts a reference string and does not upload a file itself.
- **Participant history UI incomplete:** An API exists, but the history page does not display the full order/payment history.
- **No email provider or payment gateway:** Email verification codes may be returned in development; no production email delivery is configured. Payments are manual submissions and staff verification, not real payment processing.
- Registration validation returns field-specific errors. A valid local participant requires all required fields, a 10-digit Indian mobile starting 6–9, graduation year 2020–2100, consent, and the active form UUID.

See [MANUAL_TESTING_CHECKLIST.md](./MANUAL_TESTING_CHECKLIST.md) for a detailed test matrix and explicit blocked cases.

## Troubleshooting

### Port already in use

Identify the listener:

```powershell
Get-NetTCPConnection -LocalPort 3000,8787 -State Listen -ErrorAction SilentlyContinue |
  Select-Object LocalPort,OwningProcess
```

Stop only a process you recognize and own, using its reported PID:

```powershell
Stop-Process -Id <PID>
```

Do not kill processes by name. Start the server again. The checked-in scripts use ports 3000 and 8787; changing ports also requires updating the API URL, Next rewrite, and auth trusted origins consistently.

### Wrangler startup or D1 not found

- Run commands from the repository root when using `npm run ...`; workspace scripts set the proper package directory.
- For direct Wrangler commands, first run `Set-Location apps\api`.
- Confirm `apps\api\wrangler.toml` exists and the local D1 name is `cryptera-db`.
- Do not add `--remote`; local testing should not connect to Cloudflare.
- A `database_id` placeholder is configured. Local D1 works with it; remote deployment requires real Cloudflare resource IDs.

### Migration errors

Inspect status without changing data:

```powershell
Set-Location apps\api
npx wrangler d1 migrations list cryptera-db --local
```

Read the error and the corresponding SQL file in `apps\api\migrations`. Do not use `db:seed-reset` or delete `.wrangler` as a migration fix. Back up the local database first if it contains data to keep.

### Missing environment variables or authentication errors

- Confirm only that the file exists; do not print its contents:

  ```powershell
  Test-Path apps\api\.dev.vars
  ```

- If missing, follow “Create the private local Worker variables file” above.
- The secret must be at least 32 characters. `BETTER_AUTH_URL` must be `http://localhost:8787` for the configured local API.
- Restart the API terminal after editing `.dev.vars`.
- Static login screens are a known UI limitation; a rendered login form is not proof of successful authentication.

### Frontend/API connection or CORS errors

- Confirm both processes are running and `http://localhost:8787/api/health` responds.
- `apps/web/next.config.ts` proxies `/api/*` to `http://localhost:8787/api/*`.
- Default Worker trusted origins include `http://localhost:3000`. If `CORS_ORIGINS` is set, it must include the exact frontend origin.
- Inspect the browser Network panel for the failed request, status and response body. Never share cookies, authorization headers, secrets, or participant data.

### R2 upload errors

- The local binding is `QR_BUCKET` and its configured bucket name is `cryptera-qr-local`.
- Ensure API local mode is running. Local R2 state is persisted below `apps\api\.wrangler\state\v3`; the R2-specific directory is created only after the local binding has been used.
- Do not use a remote bucket or upload real payment screenshots. The current participant page does not perform screenshot upload end-to-end.

### TypeScript or build errors

Run the existing repository scripts from the root:

```powershell
npm run typecheck
npm run build
```

If dependencies are missing, confirm the Node/npm versions above and run `npm install` from the root. Do not reinstall or rebuild just to start the servers.
