# Ledger · offline lesson fees

Reference slides 31, 33 and 36. The shell owns navigation, roles and persistence. No automatic seed, lesson import, charge, transfer, network access or account setup.

## Rules

- One posting is 1–999,999,999 whole RUB. Posting dates use local calendar days through today. A charge also records the last lesson covered and the inclusive payment deadline. No fixed relationship between these dates is assumed.
- Replay receipts against charges in deadline order, then by service date. A positive balance is debt. Excess receipts remain credit for later charges on the same pupil. Deadline totals group unpaid amounts by day. Overdue starts the next day. Coverage stops before the earliest incompletely paid service date, including ties.
- The class summary sums positive debts separately from credits. Reporting uses posting month. Opening + charges − receipts = closing. Today’s balance and overdue amount stay independent of the selected month.
- Reconciliation compares one pupil’s monthly receipts against a manually entered whole-RUB statement total, including zero. Only exact matches persist. New or corrected postings invalidate affected monthly checks. Correction and void retain the before/after values, reason and local day in the teacher journal.
- The preview calculates three dates including the initial day. Each date is clamped independently to month-end. No schedule is saved.

## Storage and access

`staff.books[id]` contains entries, changes, checks and a revision. One `api.batch` commits the pupil book and `home:<id>` projection, comparing both prior revisions. The fresh staff reducer preserves edits to other pupils. A conflict rejects the batch. Drafts remain in the open form. Leaving the module discards drafts.

The parent gets only the linked child’s summary and dated receipts. Only teacher t1 can record charges, receipts, checks, corrections and export. CSV has one row per pupil, an explicit period and report day, UTF-8 BOM, semicolons and CRLF. Text is quoted and protected against leading spreadsheet formula characters. No private notes or internal IDs. Browser roles simulate access locally.

## Verification

From `modules`, run `node --check ledger/app.js` and `node --test ledger/tests.js ledger/qa.cjs`. The second test file belongs to the QA team. Both suites use in-memory test doubles. See handoff.md for browser coverage.
