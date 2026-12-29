# Work QA · 29 Dec 2026

## Student drafts · HQ rerun

**No critical Work failure reproduced.** The earlier eight mount failures came from the QA fixture rejecting `self`. The harness now maps that key to `self:<user.id>` as in [database.js](../database.js), observes the leave guard and opens a fresh submitting tab after the other tab saves a sample. All nine earlier tests and assertions remain.

- **Reload and cleanup.** Two assignments of the same problem retained separate drafts. After closing and remounting, the latest draft restored the partial decimal, multiline text and synthetic photo. Sending it cleared only that assignment and advanced its version. The second pupil's draft and the first assignment stayed intact. Reopening the submitted paper showed no unchecked answer or Send button.
- **Two tabs.** A stale submission with an unchanged answer revision hit the private version check. Neither the staged paper nor the draft cleanup committed. Loading the saved version waited for the remote cache update. After recovery, exactly one paper contained the newer text. A delayed edit in the other tab triggered the leave guard, preserved its local input and could neither recreate the draft nor duplicate the paper.
- **Interrupted submission.** Send waited for the last edit while the first write was paused. An injected failure after the paper and cleanup reducers ran left zero papers and a reloadable draft containing the final text. After remounting, double-clicking Send produced one paper, an empty draft map and no practice event.

## Local rerun

Run from `modules` with Node 24.24.0. No packages or network. The tests read the sibling Homework checkout and the local Inbox module.

| Command | Result |
| --- | --- |
| `node --test work/qa.cjs` | 12/12 passed, including three new draft regressions. |
| `node --test work/tests.cjs work/qa.cjs` | 26/26 passed, including the 14 implementation cases. |
| `node --check` on `work/app.js`, `work/qa.cjs`, `work/tests.cjs` | All parsed. |

## Verified in Node

The harness mounts the original Work script and the Inbox destination with simulated fields, events, clock, image decoding, canvas and atomic storage. It checks listener, timer, watch and object URL cleanup. All examples are synthetic.

- **Source fidelity.** All 8 problems match `DDPHYS-Homework/docs/prototypes/homework-design/work/physics/data.js`, including diagrams, keys, hints, rubrics and solutions. The comparison removes duplicate KaTeX layout and retains native MathML. All 154 grading and 198 XP comparisons passed. Homework `work/core.js` was absent. Platform [core.js](../../work/core.js) confirms one XP award per problem, penalty rounding, cooldown and zero XP on early reveal.
- **Assignment and answers (15, 24, 33).** A teacher assigns a local deadline to g2. Invalid or expired times fail. g1 students and their assistant cannot select that task. Checks cover decimal commas, tolerance limits, partial locks, single and multiple choice, invalid input without penalty, hint costs and a 20-second pause after the third error. Reassignment, practice, photo review and resubmission preserve XP. A failed result write retries with the same ID on remount.
- **Review (16, 33).** Invalid, removed and superseded files cannot reuse a stale photo. Hints preserve the draft. A late paper retains its flag. A g1 assistant drafts marks and feedback. The teacher publishes. Pointer and keyboard inputs exercised pen, arrow, frame, undo and escaped text. Presets append to a typed comment. A stale reviewer cannot overwrite the first review. An unchanged revision fails. A corrected submission preserves both scores (1/3, 3/3) and the first paper's marks. Grade history contains neither images nor marks.
- **Inbox (17, 33).** Both appeal buttons resolve the correct `paperId` and score. A simulated first-attempt thread links back to the expanded first paper. An unknown attempt displays a warning. Correct answers suppress seven reminders without creating manual grades. The tower photo stays due. A teacher return reactivates the reminder until resubmission.

## Study integration (24) · resolved on rerun

Separate in-memory probe with the current Work and Study handlers. The route mismatch is resolved. Two wrong skill-2 checks (`throw-time-1`, `tower-1`) followed by «Разобрать последнюю ошибку» on tower opened only «Бросок с башни» using `{sourceModule:'work',sourceId:'tower-1'}`.

Initially a correct `tower-2` left both problems in Study. After [Study](../study/app.js) changed, the same probe left only «Время полёта» open, including when events arrived in reverse order. This now matches the [Study handoff](../study/handoff.md). No remaining failure reproduced. Keep the delayed-event example in the Study regression suite. The in-memory probe is separate from the test counts above.

## Pending desktop checks for HQ

- Open the rebuilt `file://` page. Try real JPEG, PNG and WebP files near the limits, a corrupt file and a slow replacement. Inspect orientation, legibility and the stored JPEG URL under 1,500,000 characters.
- Compare mark positions before and after zoom, resizing and reload at 1440 and 390 px in both themes. Verify focus, keyboard operation, status announcements, native MathML and pointer capture.
- Exercise actual IndexedDB transactions in two tabs, remote notifications during edits, storage exhaustion, role changes and family reports. Follow both appeal links through a real local thread. No browser acceptance was performed here.
- For the draft check, edit one paper simultaneously in two tabs. Reload after «Черновик сохранён», resolve the stale tab with «Загрузить сохранённое», submit once and reload both tabs. Expect one paper, no restored draft and no stale overwrite.

## Вопросы владельцу

1. Сейчас работа после срока принимается с пометкой об опоздании. Оставить такой порядок?
2. При возврате на доработку промежуточный балл попадает в историю для семейного отчёта. Показывать его семье сразу или только после окончательной проверки?
3. На странице 16 показана шкала 0–2. В прототипе учитель оценивает решение по шкале 0–3 отдельно от XP. Подходит ли эта шкала для всех восьми задач?
