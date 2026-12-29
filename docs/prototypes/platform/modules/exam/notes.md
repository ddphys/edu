# Physics diagnostics and practice

Slides 19, 20 and 26 guided the workflow. The 25 skill numbers match skills/handoff.md and are local teaching choices. Two original tasks per skill alternate on repeat attempts. The five-item diagnostic samples skills 1, 7, 14, 18 and 23. Practice offers a worked example with different numbers. Numerical comparisons use exact decimal fractions in the displayed unit. A leading square root applies to the full fraction.

The practice exam lasts 20 minutes on the device clock. Ten short items each earn one practice point. The teacher awards 0–3 for net force, acceleration and distance in the written item. An ungraded item stays pending. A partial mark adds skill 3 once to the plan. A successful later attempt marks an earlier error as corrected. No XP or official alignment.

## Records

- `<studentId>` holds runs, variants, answers, position, timestamps and a published grade copy. Only the student edits answers in this UI.
- `private:<studentId>` holds written text and an optional JPEG, PNG or WebP per exam. The 1,100,000-byte file limit keeps the encoded URL under 1.5 MB. The capacity check leaves 50,000 characters of the API record limit for text and locking.
- `home:<studentId>` holds teacher-authoritative grades. A single batch publishes each grade and its student copy. One stable event ID per question or graded solution supports replay after interrupted writes.
- Stale editors must choose a version. Failed saves block manual submission. Expiry retries pending saves and grades the last committed answers with a warning if any failed. If the module is closed, the next student mount enforces the same deadline. An interrupted photo decode is not an attachment.

Run `node --test exam/tests.cjs exam/qa.cjs` from modules. The tests exercise simulated controls and transactions. Real IndexedDB durability, image decoding and rendering require shell QA.
