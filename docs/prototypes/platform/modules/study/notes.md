# Study

Offline module for reference pages 18 and 24. All content is original practice material. The 25 topic IDs match Skills and Exam.

## Topic and card flow

- `api.go('study',{skill})` opens a note, formula, four interactive measurements, a symbol and unit reference, a worked example and a recall prompt. Optional views are `cards` and `errors`. Omit the skill to include all topics in those views. Lesson links require matching group, skill and an active lesson in Office.
- Each topic has one built-in recall card. Teachers add text to `study/public.cards` for all groups. Drafts survive filter changes during the mount. Only the learner rates a revealed answer.
- `study/<studentId>.reviews[cardId]` holds `grade, days, due, reviewed, count`. The initial intervals are 1, 2, 4 and 7 days. With prior interval d, use 1, max(2, ceil(1.2d)), max(4, 2d) and max(7, 3d). Cap at 365 days. Add calendar days to the local date from `api.today()`. A fresh count and due check inside `api.update` prevents double advancement.
- Overdue cards precede new ones. Confidence generates no result and changes no XP.

## Numerical practice and corrections

- The generic bank has eight variants per skill. A separate worked example uses different numbers. Accept a decimal comma or point. The unit appears beside the input. Invalid syntax creates no event.
- Build the queue from the visible learner’s results. A warm-up contains up to five open items, ordered by retry count then age. Keep the original source intact. Only a checked numerical answer calls `api.result` with 0 or 1 practice point.
- Retry IDs use `repeat:` plus JSON of `[sourceModule,sourceId,attemptNumber]`. A solo retry and a warm-up retry share one prompt and ID. Reserve even inconsistent imported IDs but count only matching skills. Keep failed checks open. The current round and unsaved drafts are mount-local. Submitted outcomes and reviews survive navigation.
- Work links use `{view:'errors',skill,sourceModule:'work',sourceId}`. Match the active pupil and exact failed event. A later correct revision for that pupil, problem and skill supersedes earlier failures regardless of arrival order. Only eight known Work problem IDs qualify. Exam and Work retries use a dedicated problem when the standard skill would change the operation.
- No writes to Work, Exam, grades or XP. No remote resources, package dependencies or direct storage access.

## Verification

Run from the modules directory.

```text
node --check study/app.js
node --check study/tests.cjs
node --test study/tests.cjs study/qa.cjs
```

The Node suites exercise the registered module with synthetic local records. HQ owns file-based browser checks, the shared build, actual IndexedDB and visual verification at 390 and 1440 px in both themes.
