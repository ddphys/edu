# Lab QA · pages 28–29

Node v24.24.0, `lab/app.js` SHA-256 prefix `7CAFF2B319FA`. Both syntax checks passed. All 17 test groups passed, nine independent and eight from the implementation. The rounding diagnostic below is within the accepted tolerance.

Run from `modules` without packages, a browser or a database.

```powershell
node --check lab/app.js
node --check lab/qa.cjs
node --test lab/qa.cjs lab/tests.cjs
```

## Findings and recommendations

- **Open · explanation in #20 «Сжатая пружина».** Set x = 0,15 м and k = 20 Н/м. The exact energy is 0,225 Дж. Entering 0,23 Дж earns «Верно», yet the explanation shows 0,22 Дж. Among 250 slider pairs there are 65 exact halfway cases. Binary arithmetic moved 11 below the half-up threshold. No half-up answer was rejected. In a separate Node calculation, using integer centimetres for the displayed value, `k * Math.round(x * 100) ** 2 / 20000`, produced 0 discrepancies across 250 pairs. Apply only to the discrete answer, comparison and saved explanation. Keep continuous curve samples and the ±0.005 tolerance. This proposal is unimplemented.
- **Open · competing quiz answers.** In the two-tab simulation, tab B chose a wrong answer to Q1 while A committed 48 м first. Only A’s answer counted. B then displayed «Верно» with no indication that another tab supplied the answer. Keep first-commit scoring. If the committed outcome differs, show «Уже учтён ответ из другой вкладки». Confirm with actual tabs.
- **Fixed and retested · progress.** In #3, 8,99 then 36 at 6 с during the same clock tick originally produced one event and zero solved. Distinct IDs now keep both attempts. A rejected save keeps its ID on retry. An identical resubmission adds no event. Legacy numeric IDs still count.
- **Fixed and retested · navigation.** Under «Движение», next from #7 opens #8. The last match offers «К списку». The filtered list no longer leads to #9.

## Verified in Node

`qa.cjs` drives the registered module through its controls and event handlers. A small DOM double records markup changes. Each simulated tab reads a separate snapshot and commits to a shared in-memory event list keyed by module, pupil and ID.

- All 43 titles and reference formulas are distinct. Six topic filters return 8, 7, 7, 6, 8 and 7 scenarios. All 25 skill routes, formula search, ё/е, empty results, escaping and return links passed.
- Independent physics calculations produced accepted answers for all 18,594 slider pairs. Tests alternated comma and point. The scale stays hidden through invalid input. A valid attempt reveals it. Moving a slider clears the draft and feedback.
- Checked 101 SVG samples per current and reference curve against the physical models, each marker against the selected pair and apparatus markup for finite values. Across 685 adjacent second-slider changes, at least one plotted path changed every time. In #3 at 3 с, changing acceleration from 2 to 4 м/с² gives 9 and 18 м. In #31 and #32 the resistor labels occupy one and two levels respectively.
- All ten quiz questions were answered using the displayed options. Resuming after Q5, reviewing mistakes, returning from a trainer and retaining 8/10 after a 0/10 retake passed. Lab progress ignores other modules, other pupils and repeated successes. Delayed writes after disposal did not populate feedback.
- All 1,024 checkbox combinations matched the 12-point example and rounded percentage. No events were written. Marks reset on remount. Source scan found no external URLs, direct storage calls, XP or official exam claims in the module script or styles.
- Teacher preview switched visible pupils without writing. Direct parent and assistant mounts wrote nothing. The assistant made no outcome reads. At review time `app-shell.js` routes lab only to students and teachers.

## Pending HQ checks

1. Open the rebuilt local file at 1440 and 390 px in both themes. Check long labels, contrast, the collapsed list, slider movement by pointer and keyboard, visible focus, status announcements and return to the selected review row.
2. Inspect #3 at 3 с with both accelerations. Verify readable axes, dashed baseline and no early numerical solution. In #32 trace the two branches between common nodes. Review all sketches for physical clarity.
3. Verify real IndexedDB, reload, role changes, rejection and retry, and conflicting quiz submissions across two browser tabs. Recheck the home and skills views for one event per committed answer. Owner acceptance remains pending.

## Вопросы владельцу

- В «Сжатой пружине» при точном результате 0,225 Дж показывать 0,23 Дж и засчитывать оба соседних ответа в пределах допуска? Рекомендую сохранить допуск и округлять в разборе вверх при точной половине.
- Что показывать, если в двух вкладках выбраны разные ответы на один вопрос? Рекомендую учитывать первый сохранённый ответ и прямо сообщать об этом во второй вкладке.
