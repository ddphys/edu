# Office R&D · slides 2–4, 25–26, 33

Keep teacher confirmation. Only teachers can write `public` (`database.js`). In `office/app.js`, `api.update` deduplicates requests per pupil and slot. Teacher `api.batch` verifies the request and fresh availability, marks the slot booked, records the winner in `staff` and updates pupil and `home:<id>` together. For immediate self-booking, add a shell operation like `claimSlot(slotId)` that derives pupil identity from the session and commits atomically.

## Experiment

All three `office/tests.cjs` tests passed. Two simulated teacher tabs attempted competing confirmations in memory. The first won in both orders. Missing requests rolled back the batch. Real IndexedDB contention remains untested.

On simulated 2028-02-23 the fixture booked a 2020-01-01 slot. Require a future local start on creation, on request and inside the confirmation transaction.

## Integration

- Teacher CSV import (≤500 rows) deduplicates normalized name/group pairs. Flag namesakes for review. Export active rows only. Keep imported pupils and single-use demo codes in `staff`. Redemption creates no account.
- Preserve lesson IDs across moves in the 14-day calendar. For explicit absences, exclude cancellations and offer HTTPS recording, notes, then homework. Bind each lesson to a task ID from `work/app.js` and pass the actual pupil ID. Hide reminders after matching submission, reopen on `redo`, retain attendance.

## Estimated TCO

Assume one teacher and a stable offline shell. Remaining build takes 16–28 hours (integration 8–14, validation 4–6, desktop QA 4–8). Maintenance adds 1–2 hours/month. Year one totals 28–52 hours, excluding shell changes and teacher time.
