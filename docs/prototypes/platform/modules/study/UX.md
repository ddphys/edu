# Study UX

## Topic and recall · p. 18

At 1440 px, show the original note and formula on the left. Add an expandable offline «Справочник» with symbols, units and conditions. Use the 28% sidebar for «Решить задачу», due cards and unresolved error counts. At 390 px stack sections and arrange ratings 2×2. Keep focus outlines visible in both themes.

«Показать ответ» reveals the explanation below the question, then «Не помню», «Трудно», «Помню», «Легко», each with its next local date from `schedule()`. Keep confidence unscored.

In the teacher-only editor, preserve «Вопрос» and «Ответ и пояснение» when `change()` redraws the form. Show the destination topic beside «Добавить для всех».

## Error warm-up · p. 24

Show «Повторить» and «Исправлено» counts with `aria-pressed`. Label the full round «Разминка · 5 задач · около 5 минут». Use up to five unresolved `api.results()` items per pupil. Adjust the label. Show source, progress, answer unit and worked feedback. Keep misses open. Close only the matched error after success.

**Fix `prepare()` first.** New tasks and first direct retries both use `n=2`, repeating the disclosed answer. Queue position can also change the question for one retry ID. For retries use `n = 3 + (seed + tries) % 7` with a stable unsigned source ID hash. Check that retry alone and fifth in warm-up. Both prompts must match.

Keep `role="status"` outside replaced markup. After `render()`, focus the revealed explanation, next question or feedback. Restore filter focus on changes.
