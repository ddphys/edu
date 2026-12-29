# Desk R&D · slides 32–33, 36

## Recommended workflow

Build the teacher’s morning list on demand. Join today’s uncancelled lessons with absences, positive balances, pending papers and recent correct/missed skills for praise or review. Sort reminders and assignments by deadline. Flag open follow-ups and open/redo tasks only when the local minute exceeds the deadline. Recheck on focus and minute changes.

Keep family stage, notes, next step/time, post-trial plan and editable invitation/plan/follow-up drafts in teacher-only `staff`. Never send. Share only g1 assignments through `team`. Assistant a1 submits a report. Teacher t1 returns or accepts it. Match task ID and revision in fresh reducers. Commit both records and actor/time/action history via `api.batch`. A persisted daily queue would require invalidation across modules and midnight.

## Offline experiment

Node ran `desk/app.js` against `database.js` with in-memory storage and form doubles. The open → review → redo → review → done cycle reached revision 5 on both keys. Stale submissions, stale approvals and g2 assignments failed as expected.

- Editing notes reopened a closed reminder. Preserve closure until explicitly rescheduled.
- Direct a1 writes of `team.done` hid an open task from the teacher. Derive completion from `staff`. Treat shared history as advisory. Roles simulate access locally.

## Estimated effort

One developer, existing shell, four fictional pupils, no backend. Build 32–52 hours (dashboard/contacts 12–20, workflow/audit 12–18, QA 8–14). Monthly regression and minor fixes 2–4 hours. First year 56–100 hours.
