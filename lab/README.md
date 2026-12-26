# DDFizz local pilot

**Use fictional records only.** This review build runs on one computer. Keep the original site, course files and main branch unchanged. Review the modules independently, then export a shortlist. The Russian interface contains original study material. It does not certify exam coverage or predict a score.

## Start and review

Use Node.js 24, tested with 24.24.0. From a repository checkout, run the normal root `npm ci` once to install the site fonts. The review kit includes those local fonts. No database service or cloud account is needed.

1. On Windows, double-click **Start DDFizz.cmd**. On other systems, run `node lab/server.mjs` from the project root. Keep the terminal open. Open the printed private link only if the browser does not open. The first link expires after ten minutes and works once.
2. The teacher can create a local login from the top bar. Pick a unique test passphrase of 15–128 characters. Until enrollment, restart the local process for a fresh owner link. After enrollment, use the saved login. Use one running process per data file.
3. Try the first sample student via the top bar. Solve the cyclist task with 2, then reload and inspect the teacher history. Preview writes to that sample profile. For a separate login, create a fictional pupil and redeem the invitation in another browser profile on this computer.
4. Open module selection at the end of the sidebar. Star a complete module or its preferred variant. Download the JSON shortlist. The design studio separately remembers a layout and motion pair. Nothing publishes automatically.
5. Stop with Ctrl+C. Future launches reuse `lab/data/pilot.sqlite`. Keep your working folder. Never send it to anyone after entering data.

## Choose modules

| Goal | Independent folders under web/ | What to compare |
| --- | --- | --- |
| Write and issue homework | editor, generator, teacher, coverage, sheet | One task or bulk rows, direct calculation or conversion, student or task view, two print layouts |
| Move content | transfer | Preview a matched file pair, save drafts, export a full teacher bank or limited student progress. [Limits](web/transfer/NOTES.md) |
| Return to study | student, focus, planner, notebook | Topic list or resume, pin a task, plan by day or time, guided or free notes |
| Repeat and look up | cards, atlas, resources | 30 recall cards and personal prompts, fixed or adaptive intervals, 40 worked formulas, guided route or source catalogue |
| Practise the exam | diagnostic, exam, written, collection | Mixed or branching checks, timed practice or short series, six worked cases, curated or generated sets |
| Explore physics | lesson, graphs, units, circuits | Pendulum experiment or calculation, motion in either direction, instrument readings and SI, circuit predictions and targets |
| Compare and operate | design, ideas, health | Three layouts and three motion styles plus motion off, shortlist, teacher-only storage status |

Start with the database, identity, task bank, teacher and student loop. Compare the rest independently. The [research bank](docs/research/README.md) links alternatives, evidence and proposed acceptance tests across 20 decisions. Learning outcomes and teacher approval remain open. Online references require a connection. Check the official year before teaching.

## Integration boundaries

- `web/sections.mjs` registers roles, names and alternatives. A section exports `mount(root, ctx)` from `index.mjs`, may return a cleanup and owns scoped CSS. The shell supplies the signed-in viewer, API, navigation, abort signal and versioned module notes. Remove shortcuts and the student's optional focus handoff import together if separating modules.
- Server routes enforce roles independently of navigation. Teacher answers, assignment grading and immutable revisions stay in SQLite. A publication edit never retargets existing assignments. Numeric fields compare decimal text at a common integer scale. The pilot imports the original pure engine and type definitions, with separate decimal and skip handling. The original browser-based course still works independently.
- Actions and batch imports use durable request receipts. Reuse an ID only for an identical retry. The client refreshes progress after grading. Edits and notes use versions to reject stale writes. A module can store up to 128 KiB per viewer. Unsaved homework field text is temporary. Practice examples in the static modules are intentionally inspectable.
- Teacher-issued invitations and sessions expire after 10 minutes and 8 hours respectively. Passwords use salted Node scrypt. Password changes revoke other sessions and outstanding tickets. Revoking a session alone cannot disable a login. No public signup, external email delivery or remote password reset. Cookies use HttpOnly and SameSite Strict on loopback HTTP. Never expose this launcher through a proxy.

## Recovery

Use an existing private directory outside the public tree. Keep the snapshot and matching manifest together. Protect them independently of the working copy. A manifest detects accidental differences but cannot authenticate a replaced pair.

```sh
node lab/ops/recovery.mjs backup lab/data/pilot.sqlite private/snapshot.sqlite
node lab/ops/recovery.mjs restore-reset private/snapshot.sqlite private/recovered.sqlite
```

Both operations require a new destination. The recommended recovery clears sessions, invitations and credentials only on the restored copy. Keep it isolated. Verify homework, attempts and notebook state, reconcile deletions, then use a separate review folder with this copy as its data file. Set a new teacher login and invite students again. Plain `restore` preserves snapshot passwords, including ones changed after backup. Never reopen that copy without reconciliation. No remote operation is enabled. See [hosting gates](ops/hosting/README.md).

## Verification from a full checkout

Run the site checks per the repository guide. Install the formula dependencies via the normal build before the desktop browser tests. Use a current local Chrome installation. No external logins are needed.

```sh
node --test --test-concurrency=3 lab/server/checks.mjs "lab/tests/*.mjs" "lab/web/*/checks.mjs" lab/ops/checks.mjs "lab/ops/hosting/*.checks.mjs" lab/browser/retry.mjs lab/browser/accounts.mjs lab/browser/bank.mjs lab/browser/sections.mjs
node lab/browser/fixtures.mjs
node lab/browser/accessibility-run.mjs
node lab/ops/hosting/check-backup.mjs
node lab/ops/hosting/burst.mjs
```

The automated viewport and focus checks use synthetic Chrome sessions. They do not establish screen-reader support, physical printing, native mobile behavior, production readiness or user acceptance. Keep real student information out of this pilot.