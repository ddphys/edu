# Family · slides 30, 33, 35

## Report

`family/app.js` restricts parents to `user.child`. Teachers select one visible pupil. Recompute local Monday–Sunday weeks or calendar months. Join group lessons to marks by ID. Count only marked, uncancelled lessons. Compare each pupil’s accuracy with the previous period by skill when both have attempts. Group homework by deadline. Use the latest valid published grade per task. Returned work remains open.

Use the same sheet for HTML download and print/PDF. Keep payment status and the pupil’s ledger link outside it. Live totals reflect corrections. Frozen snapshots preserve issued totals but require reissue rules.

## Consent

Reserve consent and withdrawal for the linked parent. Check consent revision and monthly poll uniqueness inside `api.update`. HQ should gate linked student home and deep links using a consent flag without poll data. Family alone cannot enforce slide 35.

## Experiment

Node with mocked DOM and API, 2026-03-01. Weekly attendance, accuracy and accepted homework were 1/2, 1/2, 1/1. Monthly totals were 0/1, 0/1, 1/1. Requesting s2 retained s1. HTML omitted poll and grade comments.

Simulating delayed notification after withdrawal allowed download and print calls until refresh. Add a fresh consent read in `database.js` before either action. Verify both actions fail closed across two real tabs.

## Estimated effort

One developer, existing offline shell. Build 32–48 hours including integration and QA. Maintenance 2–4 hours/month for regression tests and schema changes. Year one 56–96 hours.
