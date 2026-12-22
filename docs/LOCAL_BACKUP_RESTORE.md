# Local D1 and R2 backup and restore

These are local-only procedures for the checked-in Wrangler configuration. They do not back up or restore Cloudflare production resources. Use synthetic data. Never overwrite the original backup. Stop the API Worker before copying Wrangler's SQLite/R2 persistence directory.

## What is backed up

- D1 portable SQL export: Wrangler export of local database `cryptera-db`.
- Complete Wrangler local state snapshot: `apps\api\.wrangler\state\v3`. This includes the D1 SQLite/WAL state and any local R2 state that has been created. Copying the whole state root is intentional because Wrangler's internal R2 file representation is version-managed.
- At inspection, a local D1 database existed; no R2 object directory or uploaded QR/payment-proof files existed yet. The state snapshot preserves R2 data after it is created.

## Create a dated backup

Run in PowerShell from the repository root after stopping both dev servers with Ctrl+C. The timestamped directory is new; if that name already exists, choose another timestamp rather than deleting or reusing it.

```powershell
$repo = (Get-Location).Path
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backupDir = Join-Path $repo "backups\local\$stamp"
New-Item -ItemType Directory -Path $backupDir -ErrorAction Stop | Out-Null
$sqlFile = Join-Path $backupDir "cryptera-db.sql"

Push-Location apps\api
npx wrangler d1 export cryptera-db --local --output $sqlFile
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "Local D1 export failed; keep the directory and inspect the error." }
Pop-Location

$stateSource = Join-Path $repo "apps\api\.wrangler\state\v3"
if (Test-Path -LiteralPath $stateSource) {
  Copy-Item -LiteralPath $stateSource -Destination (Join-Path $backupDir "wrangler-state-v3") -Recurse -ErrorAction Stop
} else {
  throw "Wrangler state directory was not found; no complete state backup was made."
}

Get-ChildItem -LiteralPath $backupDir -Force -Recurse |
  Select-Object FullName,Length
Get-FileHash -LiteralPath $sqlFile -Algorithm SHA256
```

Expected:

- Wrangler reports a successful local D1 export.
- The dated directory contains `cryptera-db.sql` and `wrangler-state-v3`.
- `Get-FileHash` prints a SHA256 hash for the SQL file.
- The copied `wrangler-state-v3` contains `d1`; it will also contain the local R2 persistence data when R2 has been used.

The example directory is under the repository's `backups\local` path. It is not ignored by the current `.gitignore`; do not commit backups. Store sensitive backups in a protected location and remove them only under your data-retention policy.

## Restore by replacing the local Wrangler state (full D1 + R2)

Use this to recover the exact local state snapshot. It restores all persisted local bindings, not only one table. Keep the original backup intact.

1. Stop the API Worker and frontend with Ctrl+C.
2. Set `$backupDir` to the exact dated backup folder you intend to restore.
3. Run this from the repository root. It moves the current active state into a new pre-restore folder, then copies the backup state into the active location. It does not delete or overwrite the backup.

```powershell
$repo = (Get-Location).Path
$backupDir = "C:\Users\sanja\Downloads\D\Projects\Clg Pro\Cryptera2k27\t3\backend\backups\local\YYYYMMDD-HHMMSS"
$backupState = Join-Path $backupDir "wrangler-state-v3"
if (-not (Test-Path -LiteralPath $backupState)) { throw "Backup state directory not found." }

$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$activeState = Join-Path $repo "apps\api\.wrangler\state\v3"
$safetyDir = Join-Path $repo "backups\local\pre-restore-$stamp"
New-Item -ItemType Directory -Path $safetyDir -ErrorAction Stop | Out-Null

if (Test-Path -LiteralPath $activeState) {
  Move-Item -LiteralPath $activeState -Destination (Join-Path $safetyDir "v3-before-restore") -ErrorAction Stop
}
Copy-Item -LiteralPath $backupState -Destination $activeState -Recurse -ErrorAction Stop

Get-ChildItem -LiteralPath $activeState -Force -Recurse |
  Select-Object FullName,Length
```

4. Start only the local API and verify the restored data with the D1 queries in [DATABASE_INSPECTION_GUIDE.md](./DATABASE_INSPECTION_GUIDE.md).
5. Verify QR/proof reads against the local R2-backed routes if the backup contained those objects.
6. Keep both the original backup and `pre-restore-*` safety copy until the restore is accepted.

If the restored Wrangler format is incompatible with the installed Wrangler version, stop. Preserve the original backup and safety copy; do not delete them or run destructive reset/seed commands.

## SQL-only backup and restore cautions

The SQL export is an additional portable backup. Importing it into a non-empty local DB can fail or conflict because tables already exist. Do not execute it against the current database as a routine restore. For a full tested recovery, restore the complete `wrangler-state-v3` snapshot as described above; retain the SQL export for inspection or a carefully planned recovery into an isolated fresh local state.

Never use `npm run db:seed-reset` as a restore command. It deletes selected local test rows and resets the Cryptera ID sequence; it is not a backup.

## Verify the backup is present

```powershell
Get-ChildItem -LiteralPath $backupDir -Force -Recurse |
  Select-Object FullName,Length
Get-FileHash -LiteralPath (Join-Path $backupDir "cryptera-db.sql") -Algorithm SHA256
```

Confirm the SQL export has nonzero length and the `wrangler-state-v3\d1` directory contains the local D1 state. If R2 objects existed before backup, confirm the full state snapshot was copied after stopping Wrangler. A SQL export alone does **not** back up uploaded images.
