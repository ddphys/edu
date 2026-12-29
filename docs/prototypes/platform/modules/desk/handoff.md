# Desk integration

**Ready for HQ rebuild.** On 2026-12-29 at 16:16:56 local, `node --check desk/app.js`, `node --check desk/tests.cjs` and `node --test desk/tests.cjs desk/qa.cjs` passed. 20 local + 12 peer cases, no skips. A separate real-timer check with database.js and in-memory requests verified desk/self:t1 isolation from a1 and atomic cleanup.

- Account-private `self` autosave covers contact fields and templates, new assignments, reports per task and teacher feedback. Reopening restores eligible drafts. A newer record invalidates its old draft. Conflicting tabs cannot clear another revision. `api.beforeLeave` warns while writes are pending or failed and unregisters on disposal.
- Six focused cases cover privacy, role and form switches, draft removal on submit, stale revisions, overlapping writes, failures, idle autosave and fast remount. The updated peer fixture now supplies a form reference for ordinary edits and keeps an explicit unbound-input case.
- Inbox still selects `family-optics / pupil-force / none` for the family, pupil and stale links. Desk edits did not touch shared files, XP or peer QA.
- HQ browser check requested. Type a contact draft, wait for «Личный черновик сохранён», navigate away and back, reload, switch roles and switch between two reports. Confirm only the author resumes the correct text. Try immediate exit while saving and verify the warning. Check native IndexedDB, two tabs, keyboard and both themes at 390/1440 px. No GUI or shared build run by Desk.
