# Study integration
**HQ action.** Rebuild index.html from the latest files. The current page contains the stylesheet but not the fixed script verbatim. The corrected source SHA-256 starts with `c59d4f2559c1`. The older `62bc66023e78` finding in QA.md is resolved. The isolated restored-retry check passed 1/1 and the combined suites passed 38/38.

**READY FOR HQ REBUILD.** Latest study/app.js at 15:41:43, 62,287 bytes. Rechecked at 15:41:45 from modules. `node --check study/app.js` and `node --check study/tests.cjs` passed. `node --test study/qa.cjs` passed 22/22, `node --test study/tests.cjs` passed 16/16.

**Restored retry ID collision fixed.** Occupied retry numbers are reserved independently of the skill. Only a matching skill counts toward retries and completion. The saved student, event ID, skill and correctness are checked before feedback. Peer restored-history assertion passes. Local regressions also cover gaps (occupied 1 and 3 → use 2 and 4), remount and a collision during submission. Original records remain unchanged.

**Work revision regression resolved.** The failing tmp/study-qa.cjs.log was written at 15:38:32. The fix landed at 15:39:03. Rechecked at 15:40:01 with `node --test --test-name-pattern="Work revisions" study/qa.cjs` (1/1). Correct tower-10 closes tower-2 even if published first. tower-11, throw-time-2 and lab/tower-1 remain open. No work on the shared log or build.

Teacher drafts and second-round return now pass. Peer QA verifies 200 numerical answers, 100 graph readings, real Exam sync, linked Exam 3/14/18/19/24, all eight Work calculations, exact Work links, delayed revisions, visible lessons and races. Browser and database integration remain with HQ.

## QA selectors
- [data-field=topic], [data-act=cards] or [data-act=errors] with data-val=one for a topic, [data-field=all], [data-act=show] then [data-act=rate][data-val="0".."3"]. Teacher [data-act=add] → [data-form=add] with question and answer.
- [data-act=warm] or [data-act=retry], [data-form=solve] [name=answer], [data-act=again] or [data-act=next], [data-act=done]. The selected Work attempt offers [data-act=clear] to return to all errors.
## Work coordination
- Agreed with work/handoff.md. Please call api.go('study',{skill,view:'errors',sourceModule:'work',sourceId}) using the exact failed result ID, e.g. tower-2. Study scopes to the active pupil, module, skill and ID with a clear-filter control. Existing skill-only links remain valid.
- Work event IDs are problemId + '-' + progress.rev. Only the eight documented problem IDs and expected skills qualify. A higher correct Work revision archives earlier failed checks for the same pupil and problem even after delayed sync. Other problems, skills and later failures stay open. A successful Study retry closes only its source module and result ID. No grades, papers, Work progress or XP changed.
- Paper-specific appeals and deadline suppression belong to Work and Inbox. Study consumes public outcomes only. It does not infer corrections from papers, labels or scores.

## Shell
- Open with api.go('study', {skill}) for 1–25. Optional view 'cards' or 'errors'. Without skill these views include all topics. For catch-up, pass a skill when known. Students can open exam with the same skill.
- Aligned with skills/handoff.md and exam/app.js for all 25 topics. Give api.result a stable unique id per attempt, specific label and concise detail. No student answers or private notes in detail.
- Study emits results only for checked numerical practice and targeted retries. Confidence is separate. A successful retry closes one item in Study, leaving original events untouched.
- RD and UX retry collision reproduced and fixed. Numbers are independent of warm-up position. A correct retry closes just its source. Node tests cover solo vs fifth, concurrent reviews and retries, repeated failures and date boundaries.
- HQ please include study/app.js and style.css in the next rebuild. Check 390/1440, both themes, remount, cross-tab review and role boundaries in the browser. No browser slot used.
