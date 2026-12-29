# Skills QA · pages 20–21, 25–26

**All 27 local tests passed.** Verified `skills/app.js` (SHA-256 prefix `81A5CB4B57FF`) under Node v24.24.0. The independent fixture mounts the registered module, dispatches its rendered controls and forms, and supplies in-memory records and watcher notifications. It uses fictional pupils and physics data.

## Local checks

| Run from modules | Observed |
| --- | --- |
| `node --check skills/app.js` and `node --check skills/qa.cjs` | Both passed |
| `node --test skills/qa.cjs` | 15 passed, 0 skipped, 0 TODO |
| `node skills/qa.cjs --strict` | 15 passed, including Q1 |
| `node --test skills/tests.cjs` | 12 passed in the implementation suite |

The old click-only fixture rejected the new submit handler. The updated double supports click, submit, input, change and keydown. Use the strict run to fail on a recurrence of Q1.

## Q1 · Late homework link, fixed and retested

On `168F2E6F0B2C`, the strict run reproduced a missing Work link. For absent s1 on lesson A, skill 18, assign a local exercise, then link `taskA` in Office and set the latest paper to `review.redo === true`. Solving the exercise moved A into completed topics despite the outstanding redo.

On the checked revision, `assign()` records the original `officeTaskId` and `catchUp()` recognizes a later same-group link. After practice, the rendered action opens `work` with `{studentId:'s1',taskId:'taskA'}`. The redo flag and absence remain intact. The implementation suite also passed both completion orders and rejected late foreign or cancelled tasks. Keep this case separate from a teacher deliberately replacing an existing homework link in one pupil’s plan.

## Verified behavior

- **Map and group.** Verified 25 illustrative topic numbers and labels, 50 Study and Exam routes, empty states, four levels, out-of-order mixed-source events, invalid rows, lifetime totals and three recent attempts. All 75 group cells had a pupil, topic, state, tally and symbol. Two pupils with errors out of two participants and one without attempts were reported separately. Switching groups and selecting a cell changed the evidence.
- **Plan.** Verified teacher priority, three ranked suggestions, one generated exercise per topic with independently computed answers and units, wrong answers, comma decimals, retries and stable success IDs. Duplicate teacher snapshots, failed saves, fresh fields, teardown and remote refresh were exercised. Existing XP survived the assignment fixture.
- **Absence.** Verified visible uncancelled lessons, escaped titles, focused lesson, private topic choice, Office, Study, Work and Inbox routes. The teacher replaced two existing homework links with exercises in one pupil’s plan. The earlier same-topic issue in `RD.md` did not recur. A generic success closed neither exercise. Solving A left B open. With the homework linked initially, submission, redo, resubmission and acceptance moved only A through the expected states.
- **Scope.** Student and teacher routes are enabled in the inspected shell. Parent and assistant checks use direct mounts only. Shell permissions and persistent storage still need integration tests.

## Pending HQ checks

Check the built file at 1440 and 390 px in both themes. Verify contrast, sticky names, keyboard focus and return, scroll restoration and live announcements with a screen reader. Run real Office → Skills → Work and teacher → pupil flows across two tabs, including reload, role change, IndexedDB failure and recovery. Verify the home reminder separately. The Node runs cover handler logic and markup only.

## Вопросы владельцу

1. Если к тренировке после пропуска позже добавили домашнюю работу, тема считается пройденной, когда ученик решил задачу и учитель принял работу. Подходит ли это правило?
2. Достаточно ли двух верных ответов подряд по теме для уровня «Уверенно», если оба ответа получены в одном тренажёре?
