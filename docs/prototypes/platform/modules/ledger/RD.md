# Ledger feasibility

Slides 31, 33, 36 place online payments and autopay in future scope. Preview three monthly fees in memory, clamping the original day to month-end. No posting, payment or network.

## Design and recommendations

`ledger/app.js` allocates whole RUB by deadline then service date. Replay costs O(n log n) per pupil. Positive balance means debt, negative means credit. Overdue starts after the deadline. Stop `paidThrough` before the first uncovered lesson. A mutable total saves sorting but loses coverage history.

Match monthly receipts against the entered total. Corrections retain before/after records and reasons in `staff`, invalidating affected checks. Keep both revision guards in `save()`. `api.batch` in `database.js` publishes `staff` and `home:<id>` atomically.

Follow `handoff.md` and `app-shell.js`. Parents see only their linked child’s summary and history. Restrict CSV export to t1, allowlist fields and exclude notes. Role isolation is simulated.

## Offline experiment

Node exercised actual calculation functions with two 600 RUB February lessons due February 5 and 12. All 1,501 receipt totals (0–1,500) and 1,500 corrections from 900 matched expected balances, deadlines and coverage. Correcting to 500 raised debt from 300 to 700, moved the deadline to February 5 and cleared reconciliation and `paidThrough`. January 31 preview yielded February 29 then March 31 in 2028. A mock batch rejected stale writes. Test real tabs and spreadsheet import separately.

## Estimated TCO

One developer, existing shell, four fictional pupils, CSV. Build including QA 24–40 hours plus 2–4 hours/month for regression and fixes. Year one 48–88 hours.
