# Steps · slides 9 and 19

At 1440 px, keep the ruled notebook beside the sticky 320 px keypad. Show progress, problem, «Ищем t в секундах, t ≥ 0» and mode. At 390 px, offer a collapsible keypad below the active row. Keep input and feedback together.

Lock row 1, «Дано». «+ Новая строка» or Enter copies the last equation and focuses its end. Label «Проверить» with Ctrl+Enter. Show the final quantity with units.

## Priority fixes in app.js

- `updateFeedback` should place the first error directly under its row. For `4t = 12 + 2t → 6t = 12`, show «Ошибка в переходе 1 → 2. Какой знак будет перед 2t после переноса влево?» Add «Следующие строки пока не проверены» when applicable. Link the focused invalid input via `aria-describedby`. Announce once after `submit` clears `inert`.
- Replace row-index hints with diagnostics from `check`. Distinguish syntax, unsupported expressions and changed solution sets on the stated domain. For `t≥0`, accept `(t+1)(t−6)=0` and flag `t(t−6)=0` for introducing the extra root `t=0`. Keep exact parsing without `eval`. Tasks 1–2 start «С подсказками» with one question. Tasks 3–4 start «Самостоятельно» with «Подсказка» on demand.
- `keypress` should preserve selections for powers too, e.g. `2+3` becomes `(2+3)²`. Tab reaches digits, comma, fraction, powers and root. Use 44 px targets and visible focus in both themes.

Teachers select a pupil and task to inspect saved rows, mode, check count and first error in read-only mode.
