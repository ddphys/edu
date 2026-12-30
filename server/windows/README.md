# Local recovery on Windows x64

## Windows status page

Use the matching `proto/platform` installer. Its refresh action installs the collector and both `health.cjs` and `health.css` alongside the scheduled worker. After each run open `Состояние копий.html` in the private standby directory. The file is self-contained and contains only a summary. Refresh reads the latest page without starting a backup. Each status expires after 25 minutes, even when the page stays open. The 5 GiB alert is an early warning. The two stores keep independent write reserves.

The normal retention window is a minimum. Before removing an older PostgreSQL archive, at least one retained later generation must still contain its submissions, attachments and reviews and at least as much positive XP per learner, course and task. Equivalent repeated histories can rotate out. A clock rollback cannot remove the just-published generation. This guard does not preserve every historical change in other tables. Keep an independent copy off this PC.

These scripts target the pilot's fixed directory layout. Install the scripts outside the checkout. Keep classroom data, logs, passwords and backups out of version control. Use a trusted Windows account and fictional work.

| Directory | Contents |
| --- | --- |
| `D:\Codex-work\DDPHYS-Backend` | Checkout with [the classroom build](../HOMEWORK.md) |
| `D:\Codex-work\DDPHYS-Backend-Runtime` | Private runtime using `@embedded-postgres/windows-x64@17.12.0-beta.19`, `node-win-x64@22.24.0`, an empty `backup-test` directory and [the drill](verify-total-loss.ps1) |
| Runtime subdirectory `classroom` | Only the five [.ps1 files](classroom) for installation. Keep existing state, stamps, shortcuts and backups intact. |

Use PowerShell 7 on NTFS. Run the commands below in the **installed** classroom directory. The original database and cold-copy tools use the same Windows profile. The launcher binds PostgreSQL to loopback port 55437 and the classroom to 4317.

## Independent scheduled checkpoints

The Windows task runs while the owner is logged in. It does not use browser sessions. The local API may be stopped. The source classroom must already be installed and initialized. Keep the classroom's existing five scripts in place. The companion installer copies the current launcher separately as `checkpoint.ps1`. It refuses a missing data directory. After a successful independent capture it stops only a database process it started and identified while holding the classroom lock.

For the combined installation use [the platform draft](https://github.com/ddphys/edu/pull/64), docs/prototypes/platform/modules/windows/README.md. Run its installer, run the installed [worker](standby.ps1) once and use [enable-standby.ps1](enable-standby.ps1) with PowerShell 7. This creates a limited per-user task at login and every ten minutes. The local PowerShell copy avoids dependency on an app package path. Use Task Scheduler to suspend or remove “DDPHYS - резервные копии”. Keep both recovery folders. Do not place any secrets in task arguments or logs.

Each pass [checks the current physical devices](disk-number.ps1) and handles each store independently. A cold database checkpoint issues a receipt inside the launch lock. The worker checks the control file, UTC day, last metadata and archive and verifies the kit even when the stopped cluster can be left offline. A running cluster still uses the normal snapshot lock. Concurrent capture may defer the scheduled pass. Use the private standby/status.json and the installed Russian diagnostic shortcut. No fresh module data exists until the browser has permission to stage files. Browser storage, photos, credentials and exports must stay outside Git.

## Automatic copy on physical disk C

This pilot uses another physical NVMe device on the same PC. The original database stays on D. The emergency kit lives at `C:\ProgramData\DDPHYS-Recovery`, outside the checkout and user profile. A second partition on the same disk fails the installation check. The new workflow leaves manual cold copies in place.

### Install once

1. Use the fixed layout above. Build both dependency trees and the classroom as described in [HOMEWORK.md](../HOMEWORK.md). Initialize the installed classroom before enabling copies. Use the installed `classroom.ps1` from this revision. Preserve a UTF-8 BOM for launchers that also run in Windows PowerShell 5.1.
2. From the repository root run `pwsh -NoProfile -File server/windows/prepare-portable.ps1`. It requires two distinct disks and at least 3 GiB free on C. It refuses an existing destination. Keep the Node 22 and PostgreSQL 17 runtime, built classroom, migration files and demo catalog in the kit. The kit includes no original PostgreSQL password. Never copy a checkout, runtime credentials, development secrets or student files into Git.
3. After successful preparation create the empty file `portable.enabled` next to the installed launcher. Use `classroom.ps1 -Action Restart` during an idle window. Check **Группы** as teacher, or double-click **Проверить копию.cmd** on C. The read-only check authenticates all recognized completed files. It returns a failing status for a damaged generation, including an older one. If the newest file fails, it identifies the freshest verified alternative by number, date and age. Keep every file for diagnosis. No unchecked item is selectable. Recovery requires an explicit choice and a second confirmation. A complete recovery drill separately verifies restored contents.
4. After server changes, test a new kit in a drill directory before updating application files. Keep each schema-compatible kit with its snapshots. Never reinitialize a vault to update code. This revision accepts only migrations 001–006.

### Timing and limits

- The classroom starts a snapshot on launch, schedules a write about ten seconds after a successful mutation and retries every fifteen minutes while running. A write during capture schedules a follow-up. The installed stop and restart actions also request a final snapshot. Closing a browser leaves the server running. An abrupt power loss can lose changes newer than the last completed snapshot.
- The [export](../src/portable-rows.js) reads one consistent PostgreSQL snapshot and checks all table definitions. Concurrent writes can leave gaps in sequences. See [transaction isolation](https://www.postgresql.org/docs/17/transaction-iso.html) and [sequence functions](https://www.postgresql.org/docs/17/functions-sequence.html).
- A new compressed archive gets its own nonce and an authenticated filename. The writer syncs and verifies the file before publication. Identical content in the same UTC day reuses a verified copy. It keeps the newest 12 versions and one per day for seven distinct UTC days. If any candidate is unreadable, pruning pauses. Partial files are ignored. A compressed snapshot over 512 MiB or free space at or below 2.5 GiB blocks publication. A teacher can refresh to see a failed attempt. These are pilot defaults.
- `keys\recovery.key` decrypts the archives independently of the original [Windows profile credential](https://learn.microsoft.com/en-us/windows/win32/api/dpapi/nf-dpapi-cryptprotectdata). The installation grants access to the current user, local Administrators and SYSTEM. Anyone who obtains the whole folder has both key and ciphertext. Do not share this directory. A second local drive does not cover theft, malware or loss of the entire machine. Keep an additional protected offline copy before enrolling real students.

### Recover without D or the old profile

1. Preserve the **whole** recovery folder, including its original key, archive names and program files. If a Windows identity changes, a trusted local administrator must first grant the new account access to this folder and its children. Run recovery as that ordinary user. See [Windows access control](https://learn.microsoft.com/en-us/windows/security/identity-protection/access-control/access-control).
2. Open **Как восстановить класс.html** locally. Double-click **Восстановить класс.cmd**, choose the last reliable copy by number and confirm with 1. Use 0 to cancel. A failed authentication prevents import. Try an older snapshot if needed. The program creates a separate database in `restored` with a fresh password and serves only loopback on ports 55473 and 4318. Existing recovery data is never overwritten. Preserve incomplete state for diagnosis.
3. Sign in to [the recovered class](http://127.0.0.1:4318/). The first start clears sessions and open invitations. Compare staff access, photo reviews and XP against trusted records. Check account and membership changes since the selected snapshot. A recovered populated school must never prompt for a new teacher.
4. Press Enter in the launcher to stop cleanly. Running it again reopens the recovered class. This is an emergency instance on C. It cannot make independent copies until a replacement drive is available.

### Repeat with synthetic records only

Run the following from the repository root in PowerShell 7. Keep ports 55471, 55472, 48134 and 48139 free. The generated instance, application password and test profile under `backup-test\drive-<random>` are deleted after a verified copy. No path to a real database is accepted.

```powershell
$drill = & ./server/windows/prepare-portable.ps1 -Drill
& 'D:\Codex-work\DDPHYS-Backend-Runtime\node_modules\node-win-x64\bin\node.exe' server/test/disk-loss.check.mjs $drill
if ($LASTEXITCODE) { throw 'Recovery drill failed' }
```

Require an identical digest, rejection of previous access, distinct credentials, a second start and three new submissions. Run `node --test server/test/vault-inspection.check.mjs` for six isolated inspection cases. Run `npm run classroom:portable --prefix server` with a disposable TEST_DATABASE_URL to check corruption, retry and retention. The [test record](../VERIFICATION.md) explains what was simulated.

## Manual cold copies on D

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

Everything written after the chosen snapshot is outside its recovery window. The manual backup stays on the same drive. This drill does not establish recovery after losing the disk or Windows profile. The separate C workflow adds local retention. There is no off-device archive or continuous log backup.

## Repeat the loss drill

Use a quiet test window, free ports 55461 and 48109, a current Node.js on PATH and the exact paths above. Run `pwsh -NoProfile -File .\verify-total-loss.ps1` in the private runtime root. It generates a fresh marked directory under `backup-test`, never accepts a deletion path and stops only its own fixture. The runner deliberately removes its own stopped cluster and Windows credential after independently checking a backup. The original classroom is outside that target. Synthetic test directories remain for inspection.

Require the final PASS, matching table and sequence digest, fresh-logins result, rejection of old access and successful next writes. See [verification](../VERIFICATION.md).
