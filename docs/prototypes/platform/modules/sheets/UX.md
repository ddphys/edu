# Live sheets

## Student · slides 5, 8

At 1050 px, place the physics prompt and tools above 720×520 graph paper. Keep «Ручка», «Ластик», «Отменить» and «Очистить» in one row. Put «Ответ, м/с» (task unit), «Проверить», immediate feedback, retry and «Нужна помощь» on the right. At 390 px, wrap tools and stack controls below. Allow keyboard-only solving. Keep focus visible in both themes and announce feedback via a persistent polite region.

## Teacher · slides 6–8, 13

Show four live thumbnails per row on desktop, one at 390 px. Label each task button with pupil, number, status and attempts. Highlight requests even on inactive tasks in amber with «Ждёт помощи 02:10» from `help`. Show elapsed time from opening to first correct answer separately. Enter opens that sheet. «Все листы» restores focus to its button.

Sync red annotations across tabs after each stroke. Keep erasing and clearing layer-specific. Before publishing to `public.board`, preview the frozen drawing, check both layers for signatures and warn «Снимок увидят все пользователи, включая родителей». Exclude names, typed answers and timing. Keep «Завершить показ» visible.

## Priority fixes in app.js

- `click()` currently drops another stroke after erasing. Undo the last local operation by stroke ID, restoring erased strokes without overwriting remote additions.
- `refresh()` replaces focused controls on remote saves. Patch thumbnails and status in place.
- `up()` discards unsaved ink on failure. Autosave each stroke, keep it visible until commit and offer «Повторить» using the same IDs to prevent duplicates.
