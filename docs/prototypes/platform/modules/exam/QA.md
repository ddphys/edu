# Exam QA · slides 19, 20, 26

## Local result

**37/37 passed** on Node v24.24.0. The independent suite passed 22/22 and the module suite passed 15/15. No skips or TODOs. SHA-256 prefixes were `E68B20BF` for exam/app.js, `F5FCE453` for database.js and `BFB74DF0` for exam/tests.cjs.

Run from the modules directory using Node built-ins.

```powershell
node --check exam/app.js
node --check exam/qa.cjs
node --check exam/tests.cjs
node --test exam/qa.cjs exam/tests.cjs
```

**Consent fixture updated.** The harness runs database.js initialization, including its sample s1 grant. Q14 verifies that s4 starts without consent. Only simulated p4 grants access inside fixtures that need it. Revoking the grant rejects a new save from an already open student tab. The last committed answer survives. The earlier empty-store failure in handoff.md is resolved.

## Reproduced and fixed

These three issues reproduced on app.js DCD95488. Their regression tests first passed on 4D09EC2E and passed again in the latest run.

| Case | Earlier behavior | Verified after fix |
| --- | --- | --- |
| Q11 | Delay the first of two missing written events for s1. Switch to s4. The second event credited s4 with 3 points. | Recovery stays bound to s1. Two exams yield 22 events for s1, zero for s4. |
| Q7 | For № 18 (12 В, 8 Ом), `0,3/0,2` was marked wrong despite matching `3/2`. | Both earn credit. The nearby decimal `1,50000000000000001` fails on № 12 with the same target. |
| Q8 | A rejected photo write blocked «Убрать фото» and text-only submission. | Discarding the failed upload preserves the typed solution and allows submission. |

## Verified scope

The Node harness runs the actual classic scripts exam/app.js and database.js. Each tab gets a separate cache over shared in-memory transactions. The clock, focus notifications, controls, file reader and image decoder are simulated. No browser or real records were used.

- Two original forms per number. All 50 numerical targets were calculated independently from the stated quantities. Names and event numbers match skills/handoff.md. This is a local sequence for practice. No official mapping or XP was inferred.
- The diagnostic checks 1, 7, 14, 18 and 23. Invalid entries and blanks are flagged. The plan links the missed skills to Study and fresh attempts. A later success marks the old mistake as corrected.
- The exam has ten short answers, one written solution and a 20-minute absolute deadline. Remount preserves position and entries. Expired remount blocks edits immediately. Failed finalization keeps both parts open in storage for an atomic retry. Two simultaneous expiry attempts emit exactly ten events.
- Q15–Q17 cover concurrent edits. A stale editor can keep the local draft or take the saved answer. A change to part 2 after confirmation prevents both parts from being submitted until reviewed again. A failed grade publication rolls back the teacher record and the learner copy together.
- Failed saves block manual navigation and submission. A second failure at expiry grades the last saved answer with a warning. An interrupted event sequence recovers after remount without duplicates.
- With a 24 Н pull and 6 Н friction, the net force is 18 Н, acceleration 3 м/с² and distance 24 м over 4 с. Teacher marks 0–3 are separate from short-answer points. A 2/3 after ten correct short answers gives 12/13 and adds № 3 to the plan. Conflicting teacher tabs preserve the first published mark.
- The text and photo stay in `private:s1`. A direct parent mount sees the linked grade and comment, with no private solution. The shell currently excludes exam for parents and assistants. The role checks are local simulations.

## Browser checks for HQ

1. Use file:// and actual IndexedDB. Reload while typing, navigate away across the deadline, and verify time, last committed answer, warning and event count. Repeat after sleep. The timer trusts the device clock.
2. Try real JPEG, PNG and WebP files near 1,100,000 bytes, damaged files and insufficient storage. Test replacement and removal. Check the 30,000,000-character record limit with prior photos.
3. Use separate student and teacher tabs. Check BroadcastChannel delivery, pending grades, score publication, Study and Skills links. Verify keyboard focus, timer announcements, both themes and the contract widths 1440 and 390.

## Вопросы владельцу

- Оставить 20 минут для всех или разрешить преподавателю задавать время для ученика до начала пробника?
- Сейчас неполный балл за развёрнутое решение добавляет в план № 3. Нужно ли отдельно назначать № 2, если ошибка только в расчёте пути?
- Нужен ли родителю доступ к баллу и комментарию через «Кабинет семьи»? Текст решения и фото видят только ученик и преподаватель.
