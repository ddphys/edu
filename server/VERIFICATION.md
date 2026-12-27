# Local classroom verification

Verified on Windows on 2026-12-27 against PostgreSQL 17.12. All accounts, images, replies,
groups and schedules were synthetic. The browser ran desktop Chrome in separate contexts.
The narrow viewport simulates a phone. No participant, physical phone, paid provider,
public deployment, external video service or production database was involved.

## Reproduce the checks

From the repository root, install both dependency sets and build the classroom as described
in [HOMEWORK.md](HOMEWORK.md). Install Playwright using the version from the repository CI
and a Chromium browser, or set `CHROME_BIN` to Chrome. Set `TEST_DATABASE_URL` to a dedicated
test instance on 127.0.0.1 with CREATEDB permission. Keep it separate from the classroom.
The tests create and remove their own databases. Avoid printing connection strings.

```sh
npm test --prefix server
npm run classroom:test --prefix server
npm run classroom:recovery --prefix server
```

The API checks use the local CI database settings when no URL is provided. Recovery
requires an explicit URL without connection overrides. On this machine, ephemeral HTTP
ports intermittently returned a connection timeout. The successful API run used
`TEST_HTTP_BASE=48021` in the test environment to allocate consecutive loopback ports.
The suite runs serially. This option never changes the classroom listener or retries requests.

| Area | Observed result |
| --- | --- |
| [Account, grading and data API](test/api.check.mjs) | 56 checks passed on both Node 22 and 24 across five test files. This includes the existing API suite. |
| [Setup and upgrade](test/homework.check.mjs) | Applied migrations 002–005 to a populated synthetic #55 schema. Repeated migrations preserved photo bytes and progress. Foreign teachers, students and groups were rejected on submitted work. |
| [Assigned tasks](test/assigned.check.mjs) | The public lesson, grading and answers use the pinned revision and selected task IDs. Retrying publication preserves later material edits. |
| [Concurrency](test/concurrent.check.mjs) | Five applicants competed for two seats. Two sessions shared one charged hint, one award and one student history. |
| [Isolation and rollback](test/resilience.check.mjs) | Tested group moves, overlapping teachers, constraint failure, duplicate delivery, changed payloads and two competing photos. A forced submission failure left no orphan photo or consumed retry ID. |
| [Browser](test/classroom.check.mjs) | 1440 × 900 and 390 × 844 in light and dark. Separate teacher and student accounts. No page errors, console errors, unexpected network requests or horizontal page overflow recorded on the successful runs. |
| [Lesson](test/classroom-extra.mjs) | Published six original tasks. Checked pinned answers, incremental hint costs, partial locks, choices, graphs, skipped answers, practice, rank and the stored result. The scripted path ended at 49/75 XP. |
| [Alternative workflows](test/rooms.check.mjs) | Operated the drawing pad, motion editor, climbing route, evidence notes, time planner and radio channels. Checked task switching and the photo panel in each. The example payment link rejected invalid amounts and malformed data. Its family view made no API requests. |
| [Recovery](test/recovery.check.mjs) | Logged in again after restoring both a cold cluster copy and a logical snapshot. Compared every table and sequence, attempts, XP, photo bytes, feedback, marks, upload replay and the next inserts. |

The main browser exercise creates a teacher, invites a student, publishes a task, edits notes
and a recording link, and checks a wrong answer, hint and correction across two workflows.
The exercise leaves **11 XP** from 20 after a 4 XP error and 5 XP hint. It submits an image,
records a marked review, sends a correction and verifies both reviews after logout,
application restart and fresh login. Written scores never add XP.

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

- The local setup assumes one trusted teacher and a trusted Windows account. #55 has
  shared staff functions and group labels. Per-teacher isolation of submitted work does
  not establish isolation of rosters, support operations or unsubmitted legacy uploads.
- The manual copy remains on the same disk. Its saved credential depends on the Windows
  profile. A disk or profile loss still needs an independent recovery plan.
- The owner must choose retention, deletion across backups, late-work behavior, review
  amendments, access after a transfer and progress rules when reusing a task ID.
- The current payment example carries only synthetic fields in a URL fragment. It cannot
  collect money, record an invoice or grant access. The teacher invitation remains separate.
