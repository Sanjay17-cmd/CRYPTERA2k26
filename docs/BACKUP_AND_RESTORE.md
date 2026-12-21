# Backup and restore

This is an operational procedure to finalize and rehearse before live data is accepted. Cloudflare backup/export capabilities, retention, and point-in-time recovery availability depend on the account and plan; verify current options in the Cloudflare dashboard before relying on them. This document does not run remote backup/restore commands.

## Backup policy to approve

Before production, assign an owner and document:

- D1 backup/export schedule, retention, encryption, access controls, and recovery-point objective.
- R2 object backup/versioning/lifecycle strategy for QR images and payment proofs.
- Backup storage location and access audit.
- Retention/deletion rules for participant data and payment evidence.
- Recovery-time objective, escalation contact, and restore approval.

Do not treat CSV participant exports as a complete database backup. They omit relationships, settings, audit history, order/payment state, and possibly sensitive records.

## Before a backup

1. Confirm the target environment and exact database/bucket identifiers.
2. Verify sufficient authorized access and available storage.
3. Record UTC timestamp, application revision, migration version, and operator.
4. Use the supported Cloudflare D1 backup/export or dashboard process for the account. Preserve the resulting backup outside the live database.
5. Back up or version the associated R2 objects and retain a mapping to D1 object keys.
6. Verify the backup artifact is readable and protected; record checksum/size where available.

## Restore to a new or isolated target

Prefer a separate recovery database/bucket. Do not overwrite the source during rehearsal.

1. Obtain incident/owner approval and identify the exact backup point.
2. Stop writes to the recovery target and preserve a pre-restore copy of any existing target state.
3. Restore D1 using the currently supported Cloudflare process; restore the corresponding R2 objects and keys.
4. Confirm the restored schema/migration history. Apply only migrations required for the selected application revision, using the approved sequence.
5. Verify table counts, participant/order/payment relationships, latest audit records, registration settings, and R2 object reads.
6. Run health and focused synthetic smoke tests. Do not send real emails or payments during recovery validation.
7. Keep the recovered system isolated until the owner approves traffic/DNS cutover.
8. Record duration, missing data, findings, and sign-off; retain the original backup and source until recovery is accepted.

## Local development backup

For local development, use Wrangler's supported local D1 export/backup commands for the installed Wrangler version, after checking `wrangler d1 export --help`. Save the export outside tracked source files and verify it before any restore. Never use `db:seed-reset` as a restore method; it is destructive and seeds only development fixtures.

## Restore failure and rollback

If counts, constraints, or R2 objects do not match, stop. Do not expose the recovery target or discard the source backup. Preserve logs, identify the mismatch, and restore again to a fresh isolated target under an approved recovery plan.
