# Desk · independent QA · slides 32–33, 36

## Private drafts · integration retest, 16:20 local

**Resolved by HQ.** The leave prompt now warns about possible loss without promising deletion. The native Chrome dialog, dismissal while saving, reload and role isolation passed in `../classroom-test.cjs` at 390 and 1440 in both themes. The initial finding follows for traceability.

**HQ action needed for the leave prompt.** `app-shell.js` → `canLeave()` offers «Выйти из раздела и отбросить несохранённые изменения?». Desk starts saving in `beforeLeave()` **before** that choice. With an edit to s4 followed by a pending-write warning, immediate disposal and role change, the edit survived in `desk/self:t1`. It reappeared on t1 remount. The shell wording implies deletion, which this path cannot guarantee. Consider «Сохранение ещё не завершено. Всё равно выйти?» and keep «Удалить черновик» as the explicit removal action. The callback and disposal path ran in Node. Native confirmation remains a browser check.

**No cross-role disclosure observed.** The real shell role picker ran against simulated controls. Cancelling restored t1 without unmounting. Confirming switched to a1, removed the teacher view and cleared navigation parameters. Neither prompt, history nor the a1 view contained the private text. Returning as t1 restored it.

The real database permission checks ran with in-memory transactions. Private contact text and a pending closure flag survived a fast remount for t1 only. a1, p4 and s4 could neither read nor replace t1's private record. Assistant report text and teacher feedback/deadline edits stayed private through visibility and role changes until explicit submission. Cancelling deletion retained the draft. Confirming deletion preserved the saved contact.

## Reproduction

From `modules`, Node v24.24.0. Snapshot on 2026-12-29, SHA-256 prefixes for `desk/app.js` `81146dcea049`, `app-shell.js` `0a3d11989891`, `inbox/app.js` `fc3734a7c6a4`, `database.js` `8b9e2f2b83a9`.

```sh
node --check desk/qa.cjs
node --test desk/qa.cjs desk/tests.cjs
node --test --test-name-pattern="Shell role|Private contact|Private report" desk/qa.cjs
node --test --test-name-pattern="family alert" desk/qa.cjs
```

Syntax passed for both suites, both modules, the shell and the database layer. **35/35 passed** including 15/15 independent cases and 20/20 module cases. Exit 0. No skips. The shell test checks the actual recipient and restored state. The warning wording above remains a separate finding.

`qa.cjs` runs the registered Desk and Inbox modules with the actual database API. It substitutes in-memory requests, a local clock, event dispatch and a parser for the rendered form controls. Fixtures use fictional p1–p4 and consent from the linked parent for student writes. It never opens a browser or touches the user's database.

## Current integration result

**Desk → Inbox fixed and independently retested.** An open family question for `family:s1` at 10:00 precedes a pupil question for `s2` at 10:01. On the family row «К переписке» sends `{studentId:'s1',threadId:'family-optics',family:true}`. Inbox now selects the existing family conversation. The test checks its selected button and heading. No reply was sent.

| Inbox input | Previous Inbox `dc0b97784c01` | Retest `44ad2d790b21` |
| --- | --- | --- |
| Open family alert | New composer for s1 | `family-optics` |
| Open pupil alert | New composer for s2 | `pupil-force` |
| Reuse the family parameters after closure | New composer for s1 | No thread or composer |

**For Desk / HQ.** The previous recipient blocker is cleared in Node. Keep the exact selection assertions. Desk stops navigation after closure. Inbox also rejects a previously valid link after closure, a wrong pupil ID and a wrong family flag. Repeat these checks after rebuilding the combined file.

## Verified in Node

- **Morning list.** Two lessons sorted by time. Cancelled, future-day and invalid lessons excluded. One eligible absence, overdue and due-today balances, no credit alert. The last paper controls review and revision. Correct automatic work suppresses missing-paper reminders except for required photos and explicit returns. Latest skill results drive praise and review for today's group. Checked Office, Skills, Work and Ledger route payloads. No mount writes.
- **Families.** Invalid stages, unpaired reminders and a non-leap February 29 rejected. All three templates exercised, including missing plan, replacement cancellation and manual edits. Saved text escaped on remount. No send or draft in shared storage. Linked g2 parent questions appear only on the teacher side. Closing a reminder survives editing notes. Explicit rescheduling restores it.
- **Assignments.** Invalid g2 assignment rejected. A shared `done` flag cannot close a teacher task. Empty report and empty return reason rejected. Revisions 1–5 covered assignment, report, return with a new deadline, resubmission and acceptance. The teacher's records retain revisions 1, 3, 5 with both underlying reports, even after clearing shared history. Eight audit writes, two by a1 to `team` only.
- **Time and conflicts.** No overdue flag at the due minute. Timer and focus update open and returned items after the deadline without replacing a typed report. Review and accepted items stay clear. Checked midnight rollover, stale contact/report/decision rejection, simulated second-reducer rollback and listener disposal.
- **Draft coverage.** Ordinary input now references its form so autosave runs. The two original fallback checks explicitly simulate an unbound event. In that case Desk warns before leaving and only the prior saved copy is available after disposal.

## Pending HQ checks

Run the built file offline with native IndexedDB, reload and two browser tabs. Check form validation, focus, screen reader announcements, role changes with an unsaved draft, and 390/1440 px in both themes. Follow routes through the actual shell. Verify the selected recipient before replying. The Node harness cannot establish visual quality, real transaction timing, durable storage or owner acceptance.

## Вопросы владельцу

1. Личный черновик восстанавливается при возврате в кабинет. Нужно ли при выходе отдельно предлагать удалить его?
2. Сейчас просрочка поручения исчезает, как только помощник сдаёт отчёт. Нужен ли преподавателю отдельный срок на проверку?
3. В списке пропусков остаются все отмеченные отсутствия. Показывать здесь только занятия, которые ещё нужно отработать?
