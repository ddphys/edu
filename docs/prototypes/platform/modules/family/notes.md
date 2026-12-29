# Family module · 30, 33, 35

Mount through DD.register('family'). Optional params are studentId and period ('week' or 'month'). Only a teacher can select a visible pupil. Parents always resolve api.user.child against api.students, ignoring other IDs. No other role reads a record. Reports are recomputed from published data, including later corrections.

## Data and calculations

- Local calendar weeks run Monday through Sunday. Months follow the local calendar. Navigation starts in the current period and permits earlier periods. Tests use local dates and epoch millisecond attempts.
- office/public lessons must be uncancelled, in the child's group and in range. office/home:<id> supplies marks by lesson ID. Only present and absent marks through today enter the denominator. Future and unmarked lessons remain distinct.
- api.results() is filtered by exact pupil and day. Display correct answers / all attempts, with a skill breakdown in the shared illustrative order from skills/handoff.md. The comparison starts at the prior period boundary and stops after the same elapsed calendar days or at the prior period end, whichever comes first. Deltas use rounded percentages. No exam score prediction.
- work/public tasks are grouped by deadline. Use the last valid entry per task in the append-only work/home:<id>.grades projection. Redo remains open. Unpublished work shows no grade. The module never inspects student papers, answers, photos or teacher comments.
- ledger/home:<id> supplies the live balance in rubles outside the report. Unknown, debt, zero and credit are distinct. Pair dueDate only with the earliest unpaid amount nextAmount, a positive safe integer no greater than balance. When missing or invalid, refer to the ledger without dating the entire balance. The ledger link always passes the selected pupil.
- HTML download is a script-free allowlist of the same report content used for printing. Exclude contact data, consent, polls, payments, URLs, raw event text and private fields. The print button uses the browser's PDF option. Parent printing goes through that button to recheck consent.

## Parent actions

Only the linked parent writes family:<id>. Atomic api.update reducers check the current consent revision and preserve other fields. consent and history[] entries contain {id,by,at,granted}. polls[] contains one {id,by,at,month,rating,trend,note} per local month. Recommendation is 0–10, progress is a choice 0–3, and the optional note allows 400 UTF-16 code units. The poll always targets the current month, with previous responses available separately. Teacher views are read-only.

Parent export actions use a fresh api.update check even if remote notifications lag. lastExportRequest holds only the most recent {kind,at}. This records a request, not proof of a completed download or print. Failed checks block the action. Withdrawal closes the parent report and clears the draft. Prior data and previously downloaded files remain. The shell owns access to the rest of the classroom, including student routes.

## Verification

From modules, run node --check family/app.js and node --test family/tests.cjs. Peer tests are in family/qa.cjs. These are mocked Node checks. HQ covers real file://, IndexedDB, print/PDF, both themes, keyboard, 390/1440 widths and cross-tab behavior.
