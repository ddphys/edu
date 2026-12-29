# Steps integration

Ready for HQ integration. Offline classic script and scoped CSS, pages 9 and 19. No dependencies. Peer UX.md, RD.md and QA.md reviewed. See notes.md for the declared domain and proof.

## Regression evidence

Run from modules with Node v24.24.0. Rerun 2026-12-29 15:37 local on app.js (38,143 bytes, SHA-256 prefix 9DDE99B0E406) and unmodified peer qa.cjs (21,541 bytes, SHA-256 prefix 545696B12181).

- node --check steps/app.js, node --check steps/tests.js and node --check steps/qa.cjs passed.
- node steps/tests.js passed 3,159 algebra cases and 13 keypad cases.
- node steps/qa.cjs passed 15/15 tests with 0 failures, including 1,128 independently constructed transitions, role checks, malformed input, retries, conflicts and deduplication.
- Stored-data truncation reported in QA.md on DA01F29576B8 is fixed. The editor retains complete lines, warns on load and blocks grading or delivery until correction. The progress label uses the entire record. Tests 14–15 cover a 122-character line, 17 and 18 rows, initial keypad navigation, explicit corrections and a single award after correction.
- The focused stale-draft issue in QA.md was reproduced on the earlier 35,193-byte version. It is fixed. A conflict makes save return false and blocks check, Ctrl+Enter and posting before attempts change. The regression covers both controls, explicit overwrite, zero attempts immediately after overwrite, then one result after a fresh check.
- Retry of a failed save now only commits the draft. Pending checks survive later edits, failed posting and remount. Peer QA verifies ordered replay of a mistake and a success without posting the newer unchecked draft. Identical completion IDs ensure a repeated solution earns one practice point through api.result deduplication.

## Shell integration

- Open api.go('steps', {skill}) with 1 (meeting), 3 (force), 18 (current), 7 (speed). Or use taskId walk, force, current, speed. Teacher may pass a visible studentId. Parent reads linked child only. Assistant has no notebook access.
- Results only on explicit check, for a mathematical mistake or a solved task. One point per first solution per learner and task. No XP. Student record {books:{[taskId]:{lines,mode,checked,attempts,pending,resultPending,revision}}}. No other module writes.
- HQ please check 390/1440, both themes, Enter copy, keypad selection and caret, role switch and two tabs. Try walk → 2t=12 → t=-6 → t=6. Expect first wrong transition 2 → 3 with later lines unverified. Fix the sign. Check teacher view and the skill 1 event.
- Browser and real IndexedDB integration remain with HQ. The Node tests use a field model and simulated storage. No visible UI, network or Git used.
- An isolated variable with an exact numeric expression, e.g. t=12/2, completes the exercise. The notebook shows the targeted diagnostic locally. Shared history receives only a predefined task hint on mistakes, with no learner text.
