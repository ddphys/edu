# Local recovery on Windows x64

These scripts target the pilot's fixed directory layout. Install the scripts outside the checkout. Keep classroom data, logs, passwords and backups out of version control. Use a trusted Windows account and fictional work.

| Directory | Contents |
| --- | --- |
| `D:\Codex-work\DDPHYS-Backend` | Checkout with [the classroom build](../HOMEWORK.md) |
| `D:\Codex-work\DDPHYS-Backend-Runtime` | Private runtime using `@embedded-postgres/windows-x64@17.12.0-beta.19`, `node-win-x64@22.24.0`, an empty `backup-test` directory and [the drill](verify-total-loss.ps1) |
| Runtime subdirectory `classroom` | Only the five [.ps1 files](classroom) for installation. Keep existing state, stamps, shortcuts and backups intact. |

Use PowerShell 7 on NTFS. Run the commands below in the **installed** classroom directory. Use the same Windows profile throughout. The launcher binds PostgreSQL to loopback port 55437 and the classroom to 4317.

## Make and check a copy

1. Finish edits and wait for the website to confirm each submission. Run `.\classroom.ps1 -Action Stop`.
2. Run `.\backup.ps1`. A complete copy has a UTC time, unique suffix and manifest. Leave any incomplete directories untouched.
3. Run `.\restore-menu.ps1 -Mode Verify` and select the copy by number. The inspector compares the inventory, lengths, checksums, control file and shutdown state. It does not start PostgreSQL.
4. Run `.\classroom.ps1 -Action Start` to resume the classroom.

This is a stopped, whole-cluster [PostgreSQL file-system backup](https://www.postgresql.org/docs/17/backup-file.html). The manifest detects accidental damage. It is unsigned. Keep private copies under trusted control. The database files contain readable student data. Windows protects the saved database credential separately.

## After losing the local cluster

1. Stop the classroom. Preserve any remaining files and the original copy. If `local-state\data` still exists, stop here. Do not delete or replace it to force recovery. Restore into a separate isolated environment for diagnosis.
2. Choose a verified complete copy from this installation. Run `.\restore-menu.ps1 -Mode Restore`. Check the selected UTC timestamp before confirming with 1. Cancel with 0. The tool refuses occupied ports, a busy launcher, a conflicting credential, a damaged copy and an existing data directory.
3. The tool copies into a private staging directory, checks the bytes again, verifies the saved credential under this Windows profile and promotes the complete data directory. It leaves the app stopped. Keep any failed staging directory private for diagnosis.
4. Run `.\classroom.ps1 -Action Start`. The restore marker invalidates saved sessions and disables unused and partially used invitations before the first request. Existing accounts keep the password hashes from the snapshot. Review access and reset any credentials changed or revoked since that copy before allowing use. Send new invitations only when needed.
5. Sign in separately as teacher and student. Check the roster, assignment count, queue, photos, marks, grades, comments, attempts, rank and per-student XP. If prompted to create a teacher for an existing class, stop the app. Preserve the backup.

Everything written after the chosen snapshot is outside its recovery window. The manual backup stays on the same drive. This drill does not establish recovery after losing the disk or Windows profile. There is no automated retention, off-device archive or continuous log backup. Those remain prerequisites for real enrollment.

## Repeat the loss drill

Use a quiet test window, free ports 55461 and 48109, a current Node.js on PATH and the exact paths above. Run `pwsh -NoProfile -File .\verify-total-loss.ps1` in the private runtime root. It generates a fresh marked directory under `backup-test`, never accepts a deletion path and stops only its own fixture. The runner deliberately removes its own stopped cluster and Windows credential after independently checking a backup. The original classroom is outside that target. Synthetic test directories remain for inspection.

Require the final PASS, matching table and sequence digest, fresh-logins result, rejection of old access and successful next writes. See [verification](../VERIFICATION.md).
