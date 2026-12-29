# Homework module

## Content and scoring

- Local reference pages 15–17, 24 and 33. All eight problems, choices, diagrams, keys, tolerances, rubrics, hints, worked solutions, grading and XP come from D:/Codex-work/DDPHYS-Homework/docs/prototypes/homework-design/work/physics/data.js. Only the duplicate KaTeX visual tree was removed. Native MathML remains.
- The requested Homework work/core.js is absent. Platform ../../work/core.js and ../../work/homework.js define one course score per problem per pupil, penalties, the 20-second pause starting at error 3, zero XP on early reveal and unchanged XP for practice and photos. The sample notebook, 0–3 scale and quick comments follow ../../work/photo.js and ../../work/review.js.
- Keep each original course ID stable across assignments. A valid answer check produces one deduplicated practice event per revision. An invalid input, hint, reveal, upload, teacher grade or revision request produces none. The event's 0/1 practice point is independent of XP.

## Decisions

- Local future deadline, two days ahead at 18:00 by default. Late papers remain eligible and carry a late flag. Correct auto-only answers finish the assignment. Tower requires a photo. An explicit return takes precedence over auto-completion.
- One submitted revision holds one raster photo plus optional explanation. The 12 MB input limit and 40 megapixel limit bound decoding. JPEG re-encoding strips metadata and keeps each stored data URL below 1,500,000 characters. Large histories remain subject to the host's 30,000,000-character record limit. A failed commit leaves the draft available. No history is deleted automatically.
- The helper prepares a g1 draft in team. Publication requires a teacher and atomically updates the latest unreviewed paper plus the authoritative home grade history. Both returned and final scores are published. Grade history preserves paper IDs and dates. Family receives the score and feedback without a second photo copy.
- An explicit refresh handles remote writes. Per-problem revisions and submission IDs reject stale commits. Unsent drafts stay bound to the assignment or submission. A replaced or superseded image cannot overwrite the current upload.
- Study receives the selected failed Work event ID. Inbox gets the associated paper ID for appeals. See handoff.md for integration details.

## Private student drafts

- Each learner saves through the user-scoped `self` key. `drafts[taskId]` stores the previous submission ID in `target` (null initially), `updatedAt` in epoch milliseconds, `answerRev`, raw `values`, `written`, and JPEG `photo` with `ratio` and `sample`. Explicit task links take precedence over the most recently edited visible draft.
- Saves run immediately with one writer per assignment. Concurrent keystrokes coalesce. Task changes wait for pending writes. Invalid answer formats keep raw input. A hint preserves typed input privately. A valid check commits progress and removes that answer override together while retaining the explanation and photo.
- The transaction checks `draftVersions[taskId]` against the editor's version and advances it on each write. Submission commits the paper and removes the private draft in the same batch. Retaining the version rejects stale writes even after removal. Returned work starts with a new target. Grades never contain drafts.
- Failed saves keep local edits with a retry action. Conflicts keep the local copy until the learner explicitly loads the saved version. The optional host leave guard warns during an upload, write or unresolved conflict. Switching tasks during image decoding cancels that unfinished selection. Previously saved drafts survive role changes and reloads.

## Verification

Run from the modules directory with Node 24.

```
node --check work/app.js
node --check work/tests.cjs
node --test work/qa.cjs
node --test work/tests.cjs
```

The peer suite compares source fidelity and checks Inbox. The module suite exercises drafts, upload races, simultaneous grading, scoped roles, data escaping, XP, failed event replay, history and Study using the registered scripts. The DOM, image decoding and storage in Node are test doubles. Native rendering, cross-tab delivery and real browser storage belong to the HQ run.
