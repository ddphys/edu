# Club UX · slides 22–23, 27, 36

## Season and awards

At 1050px, keep the score and next action left, ranking right. At 390px stack in that order. Show month, «Демонстрационные баллы · XP не меняется», scoring rules, reset date and prize. Mark «Вы» in text. Use fictional rivals for pupils and equal ranks for ties. Keep pupil names teacher-only in rankings.

In `awards()`, pair each badge with progress and its next action. Label «Громоотвод» with the week. Preview «Сохранить карточку без имени» using the exported SVG. Keep «Печать именной грамоты» separate. Show «Откройте ещё 2 замка» at 3/5. At 5/5 print only the certificate.

## Play and city

In `challenge()`, show three weekly hits. At battle start label drills «Повторим после ошибки» or «Задача недели». Keep the physics problem, unit, decimal input, «Проверить» and hint together. A miss keeps the same task and shows a formula.

After each correct lock show `harbor(c.quest)` and `story[c.quest-1]` before the next problem. Finish with the lighthouse beam and «К наградам». Align five district buttons under the map. Wrap on narrow screens. Keep district status in text.

## Fix first

`render()` replaces focused controls and the live region on every `api.watch` update. Keep `role="status"` mounted. Preserve caret and expanded hint for unchanged tasks. Announce errors and refocus the answer. On remote advancement discard the stale draft, announce the change and focus the new heading. Set `aria-pressed="false"` on inactive view buttons. Verify keyboard focus in both themes.
