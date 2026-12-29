# Space QA · pages 10–11

**Integration recheck.** No critical finding in the pressure or selection changes. The asymmetric prism verdict is resolved in the tested source and the matching bundle. Real browser and cross-tab checks remain pending.

## Verified locally

From `modules`, Node v24.24.0. No packages or browser.

```text
node --check space/app.js
node --check space/qa.cjs
node --check space/tests.cjs
node space/qa.cjs
node space/qa.cjs --strict
node space/qa.cjs --strict --bundle
node space/tests.cjs
```

All three syntax checks and six developer test groups passed. Independent runs passed 14/14 by default, 14/14 with `--strict` and 15/15 with `--strict --bundle`. No skips or TODOs. The current `modules/index.html` includes the tested JS and CSS. Rerun the bundle check after source changes.

`qa.cjs` runs the unmodified classic script and drives its registered mount with DOM and API doubles. It uses no private geometry helpers. The bundle check compares embedded source text only.

## Resolved finding

The teacher initially saw «Ответ ученика · 15, кПа» after the learner typed `15,` without submitting. The saved flag was false and no event existed. After the implementation fix, this scenario shows «Черновик ученика» and «Ответ ещё не отправлен». Submitting `15,6` changes the label to «Ответ ученика». Both states now have regression assertions. `--strict` also checks the full draft wording and the last edited solid.

## Pressure and selection regressions

- **Inclusive endpoints.** The former upper-bound failure at `15,65` now fails the suite if it recurs. The prism accepts `15,55` and `15,65` with either separator. It accepts `15,56` and `15,64` and rejects `15,54` and `15,66`. Inputs 10⁻²¹ kPa inside and outside each endpoint produced the expected feedback and point values. The original decimal strings survived storage. The visible prompt states that both limits count.
- **Unrounded cube.** The reference is 780/(75√3) ≈ 6.0044428 kPa. The module accepts `5.9545` and `6,0544`, rejects `5,9544` and `6.0545`, and records one skill 10 event per submission.
- **Teacher selection.** Two pupils in different groups had equal prism revision numbers and opposite paths. Switching from s1 to s4 during a delayed s1 submission preserved s4's draft and contour when the s1 write completed. Each pupil received one point for their own endpoint. A subsequent prism reset left the teacher on the selected cube. Switching back restored s1's answer and path.
- **Point selection.** Selecting the last midpoint twice undid one step. Releasing a cube pointer after switching to the prism did not select a prism point. Returning to the cube retained K as step 1.

## Evidence

- Replayed all 744 vertex orders. The cube accepted 12/720 and the prism 8/24, including every cyclic start and reverse. All 592 single off-plane substitutions identified the first bad step and kept pressure locked.
- Pointer rotation changed SVG output. Cancel and camera controls left records intact. A tap selected a midpoint. For K → L on the cube, «Исправить шаг 2» retained K and suggested CD. Undo and closing by selecting K worked.
- Face-on SVG side ratios and polygon areas matched a regular hexagon of side 5√2 cm and a 5 × 10 cm rectangle. Shift-drag translated all section vertices equally. For areas 75√3 and 50 cm², a perpendicular 78 N force gave 6.0 and 15.6 kPa. Invalid formats produced no event. Wrong and correct numeric submissions yielded skill 10 with 0 and 1 point. Repeating an unchanged answer did not duplicate the result.
- Queued writes retained the other solid and an unrelated field. A rejected write blocked switching until retry. A stale save could not overwrite a newer path. After a failed result write, remount and retry used the same event ID without rewriting the section.
- Verified teacher replay, pupil switching, selected solid retention, read-only linked parent on direct mount, no assistant reads, escaped stored text, and handler and watcher removal. The shell currently omits `space` from the parent menu.

## Pending for HQ

Open the built file offline. Verify IndexedDB across reload and two real tabs. Check the teacher sees the chosen pupil’s latest work and no previous pupil’s data after switching. At 1440 and 390 in both themes, check pointer capture, drag and Shift-drag, overlapping points, focus after correction, keyboard-only completion, live announcements, and label clipping. Owner acceptance remains open.

## Вопросы владельцу

- На с. 11 преподаватель может отметить «Чертёж верный». Достаточно просмотра с автоматической проверкой или нужна отдельная отметка преподавателя?
- Нужен ли родителю доступ к построению из меню? Сейчас этот раздел есть у ученика и преподавателя.
