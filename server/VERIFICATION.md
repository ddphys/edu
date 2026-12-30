# Local classroom verification

## 2026-12-30 · concurrent actions and verified recovery

On Windows with Node 22.24.0 and disposable PostgreSQL 17.12 the combined API and classroom
access run passed all 67 checks. Independently generated request IDs used to consume both hints
when two devices showed the same first hint for one account. The regression now
asserts one hint and one wrong attempt across two sessions, a rejected stale skip and a deliberate
second hint after refresh. Guest upgrade tests cover concurrent registration and sign-in with
the previous session state. The original user, invitation count, attempts and XP were checked.

The desktop Chrome classroom run passed both themes at widths 1440 and 390. The light desktop
run truncated a committed hint response and retried in the UI. Only one hint was charged.
The two review cycles, reload, server restart and subsequent lesson passed. The separate
server-backed site passed 21 checks. The standard site passed 324 tests and 772 browser checks.
Health and vault inspection passed 26 tests, now included in the standard server test command.

The portable archive test removed a new generation and redirected its receipt to an older
readable file. A replacement captured the latest XP. Restoring it matched the database digest,
and unchanged content was reused. Logical recovery and simulated source loss also passed.
The first two-disk run read the directory before publication of the receipt. The test now awaits
a matching archive and receipt. A fresh drill restored the class using C after removing only the
disposable D source and simulated profile. It included 5 photo submissions, 3 grades, 2 pending
reviews, 6 marks and 106 XP. A newer truncated generation was rejected. The restored service
accepted three additional submissions after restart. Node allowed the child process needed for
PostgreSQL. No physical disk or Windows account was erased.

## 2026-12-29 · preservation and monitoring

On a disposable PostgreSQL cluster, `npm run classroom:portable --prefix server` restored the original database after substitutions of submissions, image data, grades, annotations and per-task XP with unchanged totals. The fixture also exercises clock rollback, repeated alternating XP allocations, corrupted archives and a complete digest comparison. The reader remains compatible with v1. Retention can exceed the ordinary 12 recent versions and seven daily slots.

The installed task rechecked both stores after the owner allowed the browser to stage work. The Windows HTML report is generated locally after each run. Run `node --test server/test/health.check.cjs` for state and timestamp checks and `node server/test/health-browser.check.cjs` for six synthetic reports at two widths in both themes. Switch the latter test to the installed Playwright and Chrome on Windows. It never reads a real archive. A fresh report confirms the archived data was readable. It cannot detect edits still confined to a browser profile.

## 2026-12-29 · independent Windows checkpoints

The installed limited-user task completed a manual trigger and automatic timer runs with the website off. The worker produced a new encrypted C generation from the stopped D classroom, verified it and left the database stopped. A later idle pass rechecked existing copies. The separate modules source correctly reported waiting before its first browser grant. Actual reboot and account recreation remain untested.

The [drive-loss drill](test/disk-loss.check.mjs) changed a test sequence after closing the HTTP application to distinguish the detached generation. It verified the new generation and same-day reuse, removed the disposable source, password and simulated profile, rejected a newer truncated archive and restored into the C-only kit. The full digest matched all 18 tables and six sequences before access reset. The synthetic fixture had four learners, five submissions with images, three grades, two pending reviews, six marks and 106 XP. Previous sessions and an unused invitation failed. Fresh logins, review of a pending photo and three new submissions passed. [Launcher guard tests](test/standby-guard.check.ps1) passed 40 checks with mocked commands. Run with PowerShell 7.

This is a failure simulation with two physical disks. No real user profile or disk was erased. A different Windows account may need administrative access to the surviving folder. Copies do not cover changes after the newest completed generation or loss of both devices.

Verified on Windows on 2026-12-27 and 2026-12-28 against PostgreSQL 17.12. All accounts, images, replies,
groups and schedules were synthetic. The earlier walkthrough used desktop Chrome.
The expanded workflow passed in Microsoft Edge and Firefox with separate teacher
and student contexts.
The narrow viewport simulates a phone. No participant, physical phone, paid provider,
public deployment, external video service or production database was involved.

## Reproduce the checks

From the repository root, install both dependency sets and build the classroom as described
in [HOMEWORK.md](HOMEWORK.md). Install Playwright using the version from the repository CI
and a Chromium browser, or set `CHROME_BIN` to the local Chrome or Edge executable.
For a second engine, install Playwright Firefox and set `CLASSROOM_BROWSER=firefox`.
Set `TEST_DATABASE_URL` to a dedicated test instance on 127.0.0.1 with CREATEDB permission.
Keep it separate from the classroom.
The tests create and remove their own databases. Avoid printing connection strings.
Use a separate screenshot directory per run. The browser suite waits for the invited
registration form after the sign-in page reloads on a fragment change.

```sh
npm test --prefix server
npm run classroom:test --prefix server
npm run classroom:access --prefix server
npm run classroom:recovery --prefix server
npm run classroom:loss --prefix server
```

The API checks use the local CI database settings when no URL is provided. Recovery
requires an explicit URL without connection overrides. On this machine, ephemeral HTTP
ports intermittently returned a connection timeout. The successful API run used
`TEST_HTTP_BASE=48021` in the test environment to allocate consecutive loopback ports.
The suite runs serially. This option never changes the classroom listener or retries requests.

| Area | Observed result |
| --- | --- |
| [Account, grading and data API](test/api.check.mjs) | 56 checks passed on Node 22 and 24 across five test files. This includes the existing API suite. |
| [Setup and upgrade](test/homework.check.mjs) | Applied migrations 002–006 to a populated synthetic #55 schema. Repeated migrations preserved photo bytes and progress. Foreign teachers, students and groups were rejected on submitted work. |
| [Assigned tasks](test/assigned.check.mjs) | The public lesson, grading and answers use the pinned revision and selected task IDs. Retrying publication preserves later material edits. |
| [Concurrency](test/concurrent.check.mjs) | Five applicants competed for two seats. Two sessions shared one charged hint, one award and one student history. |
| [Isolation and rollback](test/resilience.check.mjs) | Tested group moves, overlapping teachers, constraint failure, duplicate delivery, changed payloads and two competing photos. A forced submission failure left no orphan photo or consumed retry ID. |
| [Browser](test/classroom.check.mjs) | 1440 × 900 and 390 × 844 in light and dark. Separate teacher and student accounts. No page errors, console errors, unexpected network requests or horizontal page overflow recorded on the successful runs. |
| [Lesson](test/classroom-extra.mjs) | Published six original tasks. Checked pinned answers, incremental hint costs, partial locks, choices, graphs, skipped answers, practice, rank and the stored result. The scripted path ended at 49/75 XP. |
| [Alternative workflows](test/rooms.check.mjs) | Operated the lesson list, theory, ungraded vector exercise, assignment-specific grade links, expedition, illustrated booklet, optical dial, drawing pad, motion editor, climbing route, evidence notes, time planner and radio channels. Checked task switching and the photo panel in each. The example payment link rejected invalid amounts and malformed data. Its family view made no API requests. |
| [Recovery](test/recovery.check.mjs) | Logged in again after restoring both a cold cluster copy and a logical snapshot. Compared every table and sequence, attempts, XP, photo bytes, feedback, marks, upload replay and the next inserts. |

The main browser exercise creates a teacher, invites a student, publishes a task, edits notes
and a recording link, and checks a wrong answer, hint and correction across two workflows.
The exercise leaves **11 XP** from 20 after a 4 XP error and 5 XP hint. It submits an image,
records a marked review, sends a correction and verifies both reviews after logout,
application restart and fresh login. Written scores never add XP.

## Total loss and restored access

- [Eight access checks](test/access.check.mjs) passed, covering two teachers, students in the same and different groups, a racing claim, two upgrades, teacher-only queues, failed cross-group publication and protected support operations.
- [Logical loss](test/loss.check.mjs) rejected 14 damaged snapshot variants before import. The source database disappeared from `pg_database`. A new empty database with a different OID accepted the intact snapshot.
- The [physical Windows drill](windows/verify-total-loss.ps1) created two cold copies. The inspector checked 1,369 files in the retained copy. The script removed the marked disposable cluster and local credential. Overwrite, silent empty startup and restore from the damaged copy all failed as required. The menu restored the intact copy. The launcher found the existing accounts.
- Before invalidating access, both drills matched the complete digest of 18 tables and six sequence states. The [fixture](test/loss-fixture.mjs) had one teacher, four learners in two groups, four assignments, five distinct PNGs including one at the 3 MiB upload limit, three grades including zero, two pending submissions, six annotations, 17 attempt events and four synthetic quiz answers. The separate quiz fixture leaves the demo course unchanged.
- A 3 MiB upload exposed an 8 MiB PostgreSQL temporary-file limit while sorting serialized rows. The test now sorts intact PostgreSQL row strings outside the database. The classroom resource limit stayed unchanged. Both drills passed with the maximum-size image.
- Fresh sessions matched photos byte for byte, comments, attempts, scores, group ranks and individual XP of 41, 20, 5 and 40 (106 total). Old sessions and unused invitation capacity were revoked. Another restart, a new review and three additional submissions passed.
- The [recovery procedure](windows/README.md) covers the fixed local installation, snapshot boundary and loss of access after restore.

## Simulated drive and profile loss

1. [The portable checks](test/portable.check.mjs) used throwaway databases. A wrong key, a second initialization, a path outside the vault, an occupied target and six damaged archives were rejected. An intentional key mismatch surfaced an alarm. Restoring the key allowed a timer retry. A concurrent write did not enter an existing snapshot. Retention kept 12 good copies, ignored foreign and partial files and suspended pruning on damage.
2. [The Windows drill](test/disk-loss.check.mjs) started a fresh PostgreSQL 17.12 cluster on physical disk 1 (D) and a private recovery kit on physical disk 0 (C). It verified startup and write-triggered backups, including a digest taken independently after all test writes. Only teachers saw the backup status. A signed-out request and a student request failed.
3. The drill stopped and removed only its generated source cluster, password and profile folder. It started a [second process](test/rescue-child.mjs) using C's copy of Node 22.24, application files and PostgreSQL. The environment supplied a fresh profile, no original database URL and no developer PATH. The Node file allowlist rejected D and C's Users directory. The test allowed native child processes for PostgreSQL. This checks missing dependencies, not OS-level containment.
4. The newest, deliberately truncated file failed before database creation. The previous complete snapshot restored successfully. The independent digest matched every table and counter before resetting access. The PostgreSQL password changed. The previous teacher cookie returned 401, the unused invitation failed and a new teacher login succeeded. All five photos, three grades, two pending reviews, six marks, four quiz answers and 106 XP matched. Another restart accepted a review and three new submissions. The interactive recovery command also started a populated classroom on 4318 and shut it down cleanly.
5. The real pilot was empty during activation. Its separate copies passed integrity checks. All destructive drills used synthetic records and private test directories. No physical disk was disconnected, Windows was not reinstalled and no second Windows SID was tested.

## Backup selection under loss

Six [offline inspection tests](test/vault-inspection.check.mjs) cover partial files, multiple damaged copies, an older damaged generation, all copies failing, missing or mismatched keys, and a selection changed before confirmation. The inspection leaves the original archive bytes intact. It checks authentication, not application-level recoverability.

The Windows drill repeated with the new selection logic. The newest file was truncated. The menu refused it and accepted cancellation of the fallback. Explicitly selecting and confirming the second file restored the complete fixture. All original row and sequence digests, grades, images, marks, XP, access resets and additional writes passed. A separate CLI check on the damaged drill directory returned exit code 1 and identified the intact second file without printing a path or credentials.

## Cold restart drill

Run only against an isolated, disposable cluster with no other clients.

1. Set `RECOVERY_RESTART=1` and `RECOVERY_SIGNAL_DIR` to a fresh empty directory outside the data directory.
2. Run the recovery command. At `RESTART_READY`, the test closes the app and its pools.
3. Stop the disposable PostgreSQL instance cleanly. Copy its complete data directory to a
   separate snapshot. Restore that snapshot into a new directory. Keep the original intact.
4. Start only the restored copy on the original loopback port using the same PostgreSQL
   major version. Verify its data directory. Create the empty file `continue` in the signal
   directory within five minutes.
5. Require both success messages for reopened and logically restored data. Stop the test cluster.
   The [logical fixture helper](test/recovery-helper.mjs) is for generated data only.

The machine-local PowerShell 7 shortcuts also passed stop, copy, start and restart with
the empty classroom. The copy checked 1,363 files. A separate backup fixture matched
972 files and 27 directories. A restored copy returned the inserted marker. The helper
refused a running-service marker, PostgreSQL PID, launcher lock, two occupied ports,
a damaged control checksum and a hard link. The incomplete copy stayed separate.

## Limits before a pilot

- The connected classroom uses one group owner and a trusted Windows account. The regular
  #55 server still has shared staff functions. A backup retains the passwords and group
  memberships valid when it was taken. Review later revocations before reopening.
- The manual copy remains on the same disk. Its saved credential depends on the Windows
  profile. The portable kit has independent recovery material on C. Losing C and D
  together, a fresh Windows identity and a system reinstall still need separate validation.
- The owner must choose retention, deletion across backups, late-work behavior, review
  amendments, access after a transfer and progress rules when reusing a task ID.
- The current payment example carries only synthetic fields in a URL fragment. It cannot
  collect money, record an invoice or grant access. The teacher invitation remains separate.
