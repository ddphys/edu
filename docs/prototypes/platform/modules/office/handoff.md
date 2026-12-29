# Office ready for HQ · 2026-12-29 15:42 UTC+03

Use office/app.js and office/style.css. No shell or other module edits required. CONTRACT.md applies. See notes.md for record ownership and CSV limits.

## Verification from modules root

- node --check office/app.js and node --check office/tests.cjs passed.
- node --test office/tests.cjs passed 15/15.
- node --test office/qa.cjs and node office/qa.cjs --strict each passed 22/22, no skips or TODOs. Peer QA files unchanged. Tests exercise the application and databaseLayer with simulated storage and local time. No UI or browser was opened.
- SHA-256 prefixes for this run are app.js B4E60B655975, style.css FB647A9EBE58, tests.cjs 2A56CC354A0F, qa.cjs 5A658E04E958 and database.js F5FCE45319D6. The older tmp/office-qa.cjs.log predates the final run.

## Resolved findings

O1 and O2 check the fresh roster and lesson in the write transaction. Stale invitations and post-cancellation attendance changes are rejected. O3 splits exports by row count and UTF-8 bytes. The 501-row case exported 500 and 1 unique rows and recovered all 497 added pupils. Both consent denial and withdrawal are covered.

O4 in QA.md described the earlier 32B3C3E3BA6F build. The teacher transaction now also writes the closed slot ID alone to the other fixed pupil records. A late request checks its own fresh record and is rejected. New tests cover two cases. Both caches stale → no request saved, no pending label, occupied time shown immediately. Only public cache stale → confirmed and closed pupil records override pending requests and the previous notice clears. The peer run no longer emits a late-write diagnostic. Teacher confirmation still selects a single winner. Public write permissions are unchanged.

## Integration checks for HQ

- Send api.go('office',{lessonId}) to open a visible lesson. Optional lesson.skill and lesson.taskId link to study and work. Teacher and parent use home:<id>.attendance. Student display uses private:<id>.attendance. Only the shell can grant access.
- Open [data-do="focus"][data-key="kin2"] as teacher. Use [data-mark="absent"][data-key="s1"], [data-panel^="change-"] summary and form[data-kind="lesson"][data-key="kin2"]. Check recording selection, reschedule, cancellation and the linked catch-up flow.
- Check [data-do="section"][data-key="consultations"], [data-do="request"], [data-do="confirm"] across tabs. Use [data-panel="csv"] summary and [data-do="import-now"] to check native file selection and downloads. Verify consent withdrawal, file:// IndexedDB reloads, keyboard focus, drafts, 390/1440 px and both themes. Browser and owner acceptance remain open.
