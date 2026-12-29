# Family QA · pages 30, 33, 35

## Verified in Node.js

2026-12-29 · Node v24.24.0. From `modules`, `node --check family/app.js` and `node --check family/qa.cjs` passed. `node --test family/qa.cjs` passed 12/12. With `family/tests.cjs`, 27/27 passed including the developer's new fourth-family case. No skipped cases. The independent suite mounts the registered module with simulated DOM, per-tab cached reads, shared fresh updates and in-memory exports.

- **Access.** Parent `p1` requesting same-group `s2` read only `family:s1`, the three approved `home:s1` projections, public schedules/tasks and filtered attempts. Ledger opened for `s1`. No family reads for a student, assistant or parent lacking a visible link. Missing, revoked, incomplete and wrong-parent consent blocked the parent report. Teacher switched pupils and exported one pupil without parent controls or writes.
- **Totals.** On 2024-03-01 the week of Feb 26 to Mar 3 gave attendance 2/3, correct answers 2/3 and accepted homework 1/3. March gave 1/1, 0/1, 0/3. February gave 1/2, 4/5, 1/1. The comparison for «Скорость» was +50 percentage points. Future, unmarked, cancelled and other-group lessons did not inflate attendance. Latest published grades won. Returned work stayed open. Unknown, zero, credit, due today and overdue balances were distinct.
- **Consent and poll.** Cancel preserved the grant. Withdrawal closed the report. Re-grant preserved history and the prior response. Stale tabs could neither download, print nor submit a poll after withdrawal. Competing monthly responses produced one saved answer. Invalid values, 401-character notes and stale months were rejected. The poll used the current month even beside a historical report.
- **Exports.** HTML escaped names and titles and excluded payment, consent, poll answers, raw attempt details and grade comments. The print callback saw print mode only during the call. Storage rejection and disposal blocked output. The previous March 31 → April 1 mismatch is **fixed**. Without a refresh the file now retains the displayed March dates. The developer suite also covers Sunday → Monday.

## Shell integration · page 35

A separate Node probe executed the updated `database.js` seed and `app-shell.js` with in-memory storage and inert DOM/module stubs. The previous missing-consent finding is resolved. Seeded `s1` reached study. Unapproved `s4` saw «Кабинет пока закрыт» on `#home`, `#study` and `#family`. Revoked consent also blocked study. A valid `p4` grant opened it.

**Open for HQ.** With a synthetic `family/family:s4` record, `#study` still mounted for both `{granted:true,by:'p4'}` (missing revision) and `{granted:true,by:'p1',id:'mismatch'}` (wrong parent). Normal grants from the family UI did not produce these records. Align `database.js` read and commit checks with the parent module. Require strict true, a nonempty revision ID and the linked parent ID. Recheck restored records and preserve pending work. No change to application code here.

## Pending HQ checks

Use the assembled `file://` build and real IndexedDB. Confirm withdrawal and re-grant across two tabs, reloads, pending student work, role changes, ledger navigation, saved HTML and print/PDF output including direct Ctrl+P. Inspect both themes at 1440 and 390 px, keyboard focus and draft retention during remote updates. No browser was used in this review.

## Вопросы владельцу

1. После отзыва согласия преподаватель по-прежнему видит отчёт и может его скачать. Оставить ему обе возможности?
2. В отчёте за прошлый месяц учитываются последующие исправления оценок. Нужно ли хранить также версию на дату выдачи?
3. На странице 30 есть карточка с прогнозом, а на странице 33 — грамоты в PDF. Включать их в следующий этап? Сейчас видны фактические результаты по темам, доступны скачивание HTML и печать отчёта в PDF.
