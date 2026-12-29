# Desk · slides 32–33, 36

## Private recovery

- The shell scopes `self` by account. Each draft holds the owner, form and target, a version token and changed fields. Contacts bind to the pupil and revision. Reports and reviews also bind to the task ID, pupil, revision and state. One teacher-only composer holds the next unassigned task. No autosave publishes a record, submits a report or sends a message.
- Input, checkbox changes and inserted templates schedule an update after 250 ms of inactivity. Internal switches flush first. The optional synchronous `api.beforeLeave` starts a pending flush and warns until it commits, on failure or while submitting. Hiding the document and disposing trigger a final best-effort flush. An immediate browser exit during an unfinished transaction can lose the latest edit.
- On entry the newest eligible draft reopens unless a pupil was explicitly requested. Other drafts appear on the teacher’s day view or beside their records. Stale fields stay out of the form. «Удалить черновик» removes only the private copy. Fresh token checks stop another tab from replacing or deleting a newer version. Submission checks the authoritative record and removes the matching draft in one batch. Failed submissions preserve edits.

## Roles and records

- t1 manages contacts, follow-ups, trial plans and unsent message templates in `staff.contacts`. Closed reminders stay closed until explicitly reopened.
- t1 assigns g1 work to a1. a1 can submit a report from open or redo. t1 alone accepts or returns it. Returns require a reason and allow a revised deadline. Only open and returned tasks and pending follow-ups become overdue after their local due minute.
- For open 1 → review 2 → redo 3 → review 4 → done 5, `staff.history` stores teacher actions 1, 3, 5 with the reviewed reports. `team.history` records all transitions. A shared done flag cannot close a teacher task. Access is simulated on this device.

## Morning list

Read the current API snapshot on mount, remote updates and minute changes. No seed or cross-module writes. Today’s uncancelled lessons select the groups for practice cues. Only the newest outcome per skill contributes to praise and review. Past marked absences open Skills. Positive balances show the earliest unpaid deadline and amount when available. Latest papers take precedence over automatic completion. Correct automatic exercises need no further reminder. `tower` still requires a photo.

Pupil and family queues use the newest visible open thread for each pupil and scope. Route by studentId, threadId and family. No draft, plan, contact notes, amounts, comments or message bodies cross in route parameters.

## Verification

Run `node --check desk/app.js` and `node --test desk/tests.cjs desk/qa.cjs` from modules. The local suite uses a transactional API double. Peer QA executes the shared database layer and Inbox with in-memory storage and form doubles. HQ owns the real browser, IndexedDB durability, keyboard, two-tab and viewport checks. See handoff.md for the latest result.
