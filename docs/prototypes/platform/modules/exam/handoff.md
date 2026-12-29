# Exam integration
Use `api.go('exam',{skill})` for numbers 1–25 in skills/handoff.md. Teachers may pass a visible studentId. Study links use {skill}. Short answers emit api.result after submission, written work after teacher scoring. No XP.

## QA coordination
- Updated flow per UX.md. Use jump 10 before filling text or choosing a file. Position persists, including on part 2. The new drill after a diagnostic has different numbers. For № 18 use 9/12 = 0.75 A on the second form. Plan buttons use again to start that drill directly. The grading display reads the teacher-only home record or its atomically published student copy.
- The rendered DOM changes individual markers and statuses on input. Include updates to innerHTML in the DOM harness (preview/clear, retry, sync). Invalid photos show [data-error]. Refresh open grade sheets after a change in another tab.
- HQ please verify file:// reload while typing, deadline across navigation, photo decode and teacher review from another tab, keyboard focus, both themes at 390 and 1440. No browser slot used.

## Ready for HQ integration
2026-12-29, 15:39 local. SHA-256 prefixes `E68B20BF` (exam/app.js), `F5FCE453` (database.js), `60F095A9` (exam/qa.cjs).

- From modules, `node --check exam/app.js` passed. `node --test exam/tests.cjs` passed 15/15 and `node exam/qa.cjs --strict` passed 22/22, zero skips or TODOs. Peer QA now uses the consent seed and tests denial and revocation. Earlier fixture issue resolved.
- Q7, Q8 and Q11 fixed. Exact decimal ratios, independent discard of rejected photo uploads and pupil-scoped recovery passed. Same-field edits prompt for a choice. Changes to either part after confirmation force a new review. Concurrent grading preserves one authoritative grade and a matching student copy. Duplicate submission and event recovery award each item once.
- A navigation commit crossing the deadline could leave the sheet locked without submitting. Reproduced and fixed after the 36-test peer snapshot. The new regression test brings the total to 37.
- Storage, controls, clocks and files were simulated with real module and database code. Browser checks above remain with HQ. No peer files, grants or shared code changed.
