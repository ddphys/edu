# Hosting rehearsal

**Keep DDFizz local.** These checks use synthetic records and start no network services. An offline pass always leaves deployment at `NO_GO`. Keep this folder, the database, backups, answer files and the rest of the repository outside the public web root.

For a later private trial, use one Node process with one SQLite writer on persistent local storage. [SQLite permits one write transaction at a time](https://www.sqlite.org/lang_transaction.html). [Node's DatabaseSync calls are synchronous](https://github.com/nodejs/node/blob/v24.x/doc/api/sqlite.md). Extra connections can wait for the writer. If multiple hosts need writes or the target misses its agreed latency budget, compare a queued writer with a [PostgreSQL port](https://www.postgresql.org/docs/current/mvcc-intro.html). Recheck grading, permissions, replay and recovery before switching.

## Run offline

Use the full pilot tree with Node 24.24.0. Run here in a writable checkout. Tests create disposable directories here. The link tests require permission to create hard links and directory junctions. Stop on any nonzero exit.

```sh
node check-config.mjs
node --test config.checks.mjs preflight.checks.mjs
node check-backup.mjs
node burst.mjs
```

The samples check for drift in the proposed Linux contract. The preflight suite builds its own stages and exercises both success and refusal. The backup drill uses the real [store](../../server/store.mjs) and [recovery CLI](../recovery.mjs). It tests a v2 snapshot, failed restores, invalidation of tickets and sessions, login, retry and persistence across reopen. No personal records or arguments are needed.

**A plain restore can reactivate an old password.** The drill changed a password after backup and verified the older password worked on the restored copy. Prefer `restore-reset` on an isolated machine. This removes credentials, sessions and invitations on the new copy and requires a fresh teacher setup and new invitations. Reconcile deletions and revocations before reopening access.

## Submission benchmark

[burst.mjs](burst.mjs) creates two fresh databases. Each trial uses 24 fictional students and five assignments per student. The baseline has one worker. The stress trial releases four workers together, each with a separate connection. Paired workers send the same request for the same student. Request IDs repeat across students to test isolation. Timing starts after setup and ends when all results arrive. Percentiles cover the individual store calls including validation and serialization, without HTTP or authentication setup.

Every trial must complete within the 45-second worker timeout and return 120 pairs of matching successes. After reopen the same 120 requests must replay exactly and 120 changed requests using those IDs must fail with 409. The checker verifies one attempt and receipt per assignment, the recorded answer, status, XP, integrity and foreign keys. Busy errors, lost writes or duplicates fail the trial.

Two consecutive Windows runs with Node 24.24.0 and SQLite 3.54.1 passed all four trials. The configuration and preflight suites passed 29 tests. The recovery drill passed.

| Worker connections | Requests per second | p95 in ms | p99 in ms | Max in ms |
| --- | ---: | ---: | ---: | ---: |
| 1 | 258–428 | 5.29–5.75 | 10.01–59.23 | 11.11–231.58 |
| 4 | 347–433 | 5.40–7.23 | 304.47–351.19 | 546.83–681.16 |

The rates include retries. These short local runs show variable tail delays. They cannot establish class capacity, browser latency, sustained throughput or rental-host performance.

## Optional stage inspection

Run `node preflight.mjs <stage>` as the intended account on a **stopped, exclusive synthetic stage**. Use canonical paths without links. The stage must have these entries.

- `preflight.json` follows [the example](preflight.example.json) exactly. Give this stage its own lowercase 32-character hex volume ID and retain an independent record of it.
- `web/` contains a nonempty `index.html` and only the pilot's public assets. Exclude tests, notes, source keys and JSON. Review file contents separately.
- `data/` contains only `.volume-id` matching that ID and a writable, closed v2 `pilot.sqlite` up to 64 MiB, without sidecars.
- `backups/` is empty and writable. Never point the drill at retained backups.

The check compares schema and row digests, integrity and foreign keys, makes a [SQLite snapshot](https://sqlite.org/backup.html), restores it to temporary storage, commits a probe and verifies it after reopening. It removes both temporary copies. The volume marker alone cannot prove persistence. Any failure keeps access closed.

## Before any future exposure

1. Obtain authorization. Verify a patched runtime against the [Node support schedule](https://github.com/nodejs/Release) before changing the strict preflight pin. Verify the database volume survives app replacement and reboot. Refuse missing storage before migration or seeding.
2. The [service sample](ddfizz.service) expects a separate `lab/hosted.mjs` entry point that this pilot does not supply. Never substitute the local launcher. Require a private initialized teacher account, no bootstrap links in logs, a restricted account, strict settings from [the environment sample](host.env.example) and graceful termination.
3. Validate Linux and [Caddy](Caddyfile.example) natively. Fixture certificates are absent. Keep both listeners on loopback. Verify the [proxy headers](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#defaults), exact peer, pinned HTTPS origin and Host, same-origin writes, private invitations and [Secure, HttpOnly, SameSite cookies](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html). Test role boundaries and login through logout in a browser.
4. Agree latency, maximum data loss and downtime. Exercise representative class traffic and retries on the target. Require no duplicate or lost writes and no busy errors. Review access, data retention and deletion before handling student information.
5. Protect snapshot and manifest in independently trusted encrypted off-host storage. Rehearse a clean-host restore and credential reconciliation within the agreed limits. If a check fails, block traffic and writes, preserve the failed state and journals, and roll back only with a compatible schema. Otherwise restore to a fresh location and verify before switching.

No Linux execution, TLS, target persistence, off-host recovery, privacy approval or deployment has been verified.
