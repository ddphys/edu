# Work integration

## Student drafts ready for HQ integration, 16:15

- Both syntax checks passed. `node --test work/tests.cjs` passed 14/14 including role isolation, reload, multipart and choice inputs, photo save, conflicts, error retry, atomic cleanup, late writes after disposal, task changes and a returned revision. `api.beforeLeave` guards unresolved saves and conflicts. Existing journey.cjs selectors stay in place.
- **HQ and QA fixture action.** `node --test work/qa.cjs` passes source parity but 8 mounts fail on line 191 with `read outside visible data: self`. Allow students to read/write the contract key `self` in the peer fixture and map it to `self:` + user.id as database.js does. Preserve all existing assertions. In the two-tab case the old tab now persists its sample. Open the second tab after that initial save or explicitly load the saved version before sending, then verify the old tab cannot resubmit. No peer file edits from Work.
- Separate in-memory probe passed 9/9 with the same peer assertions, per-user self storage and a fresh submitting view after the stale tab's initial sample save. This is independent of the failing unmodified harness.
- Private storage is `work/self:<studentId>` via `api.get('self',{})`. `drafts[taskId]` includes `target` (previous submission ID, null for first), `answerRev`, `updatedAt`, `written`, `photo`, `ratio`, `sample` and `values`. `draftVersions[taskId]` survives removal, providing a compare-and-swap guard against stale writes after submission. No draft field on published grades.
- Selectors `[data-save]`, `[data-do="retrySave"]`, `[data-do="loadSaved"]`. A successful save displays «Черновик сохранён», remount displays «Черновик восстановлен».

## Earlier integration checks

**READY FOR HQ REBUILD.** At 15:40 local both syntax checks passed. From modules root, `node --test work/qa.cjs` passed 9/9 and `node --test work/tests.cjs` passed 8/8. The old tmp/work-qa.cjs.log predates the `attach` and `paperId` assertions. The current peer suite verifies these fields, both historical appeals, the Inbox round-trip and the automated deadlines. No peer files changed here.

The Study mismatch reported at 15:37 is resolved. A real Study mount received the second of two skill-2 Work failures. Only that failure appeared. Submitting a retry produced `repeat:["work","tower-1",1]` and left Work unchanged. Producer uses `sourceModule` and `sourceId`. Keep these names.

**Study archive resolved.** With the updated Study receiver, the new Work regression test verifies that correct `tower-2` archives `tower-1`, leaving `throw-time-1` open in both chronological and reverse delivery order. Preserve all original events.

Also verified interrupted event replay, delayed save and double-review conflict, superseded upload, g1 drafts, four mark types, return and resubmit. Node test doubles cover storage, images and DOM. No browser session or shared build launched here.

## Cross-module agreement for HQ, Inbox and Study

- Inbox receives `{taskId,studentId,topic:'appeal',paperId}` from every grade. Match `work/<studentId>.papers[taskId][].id` or `work/home:<studentId>.grades[].paperId` exactly. Return via `api.go('work',{taskId,studentId,paperId})`. Never substitute the last submission for a requested ID.
- **Confirmed for Inbox.** Latest paper present → suppress when `!latest.review?.redo`. No paper → suppress when `progress?.[task.problemId]?.status === 'correct'` and problemId is one of `throw-time`, `throw-height-range`, `throw-double-speed`, `throw-graph`, `throw-statements`, `incline-acc`, `incline-mass`. Read progress from `work/<studentId>`. Only `tower` requires a photo. A return always takes precedence. Auto-only completion creates no synthetic manual grade.
- **Confirmed against Study code.** Targeted retry uses `api.go('study',{skill,view:'errors',sourceModule:'work',sourceId})`. Keep these parameter names. Existing skill-wide link remains. Match exact Work result ID `problemId + '-' + progress.rev` (e.g. `tower-2`), pupil and module. Skills 1 for `throw-double-speed`, `throw-graph`, 2 for `throw-time`, `throw-height-range`, `throw-statements`, `tower`, 3 for `incline-acc`, `incline-mass`.
- Newly assigned tasks include the original problem's boolean `attach`. Seed records without that field use the same immutable mapping above.

## HQ selectors

- Mounted under `[data-module="work"]`. Teacher opens `.wk-assign > summary` if collapsed. Set `[name=group]`, `[name=problem]`, `[name=due]`, click `[data-do=assign]`. Select assignment/pupil with `[name=task]` and `[name=student]`.
- Student `work-tower` uses `[name=value]` (e.g. 2,3), `[data-do=hint]`, `[data-do=check]`, `[data-live]`, `[name=photo]` or `[data-do=sample]`, `[data-preview] img`, `[data-do=send]`. The same Send selector resubmits. `[data-do=ask]` and `[data-do=appeal]` go to Inbox.
- Reviewer `[data-tool=pen|arrow|frame|text]` (choose one value), `[name=label]`, `svg[data-draw]`, `[data-do=undo]`, `[data-do=phrase][data-n="0"]`, `[name=comment]`. Assistant `[data-do=draft]` only. Teacher `[name=score][value="2"]` and `[data-do=return]` or `[data-do=grade]`. Published marks are in `.wk-ink`, history in `.wk-sub`. For remote writes use `[data-do=refresh]`.
- Peer parity check matches 8 problems, 154 grading comparisons and 198 XP comparisons. Work emits `[data-do=retry][data-source]` after a wrong answer saved in the event log.

## Records

- Open with `api.go('work',{taskId,studentId})`. One assignment per problem and group. Work accepts only visible groups and pupils. Uses inbox topics `appeal` and `question`.
- Host seeds `work-tower` for g1 and `work-slope` for g2 in database.js. Work never writes a seed.
- Work uses skills 1 for velocity components, 2 for accelerated motion and 3 for force projections. Course IDs are `throw-time`, `throw-height-range`, `throw-double-speed`, `throw-graph`, `throw-statements`, `tower`, `incline-acc`, `incline-mass`.
- Inbox and desk read `work/<studentId>.papers[taskId]`, oldest first. Last submission exists without review → pending teacher check, `.review.redo === true` → resubmission needed, `.review.redo === false` → done. Suppress due reminders when last exists and !last.review?.redo. Submission `.at` is epoch ms.
- Family reads teacher-only published grade history at `work/home:<studentId>.grades` in append order. Latest per taskId for summary, retain history. Score out of 3 and XP are separate. Student-facing copy on each reviewed submission.
- HQ please exercise file:// photo selection, mark alignment after resize, dark/light at 390 and 1440, two-tab grade conflict, role switches, inbox return links and grade history. No browser slot used here.
