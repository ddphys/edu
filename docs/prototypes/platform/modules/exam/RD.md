# Exam R&D

Slides 19, 20 and 26 inform the workflow. `exam/app.js` diagnoses five skills and alternates two original problems per skill across 25 local, unofficial numbers. Compare numeric answers in fixed units. For № 18, accept 1,5 or 3/2 (12 В / 8 Ом). Retry with 9 В / 12 Ом.

## Recovery and feedback

Persist the 20-minute deadline, grid position and answers. Recompute remaining time on reload. A decrementing counter pauses during suspension. Device time is editable.

Retry failed autosaves before manual submission. At expiry, lock ten short answers and private text/photo together via `api.batch`. Flag unsaved fields. Teachers score 0–3 in `home:<id>` and publish a learner copy. Link mistakes and omissions to `study` and fresh drills. Add № 3 once for partial or zero written credit. Pending work carries no penalty.

## Offline experiment

In the `exam/qa.cjs` harness with `database.js` and simulated storage, failure on the third `api.result` left two events. Two consecutive remounts restored ten then retained ten via stable IDs. A failed save blocked submission. Reopening after expiry exposed no editable answer. Only learner and teacher saw the simulated photo. The learner received 2/3. Browser behavior remains unverified.

Twenty-one 1.1 MB JPEGs alone exceed the 30,000,000-character private record limit after Base64 encoding. Check capacity before attachment and offer text fallback.

## Estimated effort

One developer using the existing shell and bank. Build and QA 28–44 hours. Maintenance 2–4 hours/month for corrections and regression tests. First year 52–92 hours excluding teacher grading.
