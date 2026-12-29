# Ledger integration
- Teacher t1 and linked parent only. Open with `api.go('ledger',{studentId:'s1'})`. The parent always uses api.user.child. No student/assistant access.
- Family/desk: `api.read('ledger','home:'+studentId,null)` returns null before the first entry. Treat missing as no records. `balance` in whole RUB, positive debt, negative credit. `dueDate` is the earliest unpaid deadline or null. Compare it with api.today() for overdue. `paidThrough` is the last fully covered service date or null. Do not expose financial data in assistant views.
- Publishers: ledger writes staff and family-safe home projection atomically, no seed needed in shell. Recurring calculation stays local in memory. No payment links or network.
- HQ: please check file:// export in a spreadsheet, remount, simultaneous edits, parent isolation, 390/1440 widths and both themes. Browser reserved for HQ.

## Ready for HQ integration
- Confirmed family and desk route `api.go('ledger',{studentId})`. Family reads `balance` from the linked home key. Projection also contains `nextAmount`, `dueDate`, `paidThrough`, payment-only `history` and a revision. Guard missing data. Ledger storage starts empty.
- Rebuild the shared page from the current module sources. The module team did not change the shell, generated HTML, database or peer files.
- Read RD.md and UX.md. Node scenarios include teacher edits, projection isolation, remote revisions, private correction history, dated CSV, month boundaries and memory-only preview. QA's independent `qa.cjs` passed locally.
- Suggested browser sequence: post two 600 RUB charges for s1 with separate deadlines, one in the past. Record 900 RUB. Expect 300 RUB due on the later date. Reconcile 900, correct to 500 with a reason. Expect 700 RUB due overall, 100 overdue and a reopened check. Parent sees a 500 RUB receipt without the reason. Change pupil and verify balances remain separate. Try a second tab while editing, then reload. Verify a CSV opens with 13 columns in the local spreadsheet reader and no internal notes.
- Browser access, real IndexedDB concurrency, file download, both theme layouts and visual acceptance remain with HQ.

## HQ follow-up · ready · 2026-12-29 15:37 UTC+03
- From `modules`, Node v24.24.0 ran `node --test ledger/qa.cjs` against the current app. 11 passed, 0 failed, 0 skipped. `tmp/ledger-qa.cjs.log` matches 11/11. `tmp/ledger-tests.js.log` reports 14/14.
- The independent suite covers invalid periods, stale class export after a cancelled month change and reconciliation of two 500,000,000 RUB receipts. No failing or obsolete assertions found. No implementation, API or test changes needed.
- `ledger/QA.md` was absent at review time. The Node suites use test doubles. Browser and spreadsheet checks remain assigned to HQ.
