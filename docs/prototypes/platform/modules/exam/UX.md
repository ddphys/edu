# Exam UX · slides 19, 20, 26

## Start and practice

Offer «Диагностика · 5 задач» and «Пробник · 20 минут». Label the 5×5 practice map «Учебные номера по физике». Derive each tile’s status from its last submitted answer. Pair symbols with a text legend «Верно», «Повторить», «Ещё не решал». Selecting «№ 18 · Закон Ома» offers «Разобрать по шагам» and «Решить». Keep № 18 visible. Explain mistakes after submission («12 В / 8 Ом = 1,5 А»).

## Attempt

Place the question and unit-labelled input beside a sticky rail with countdown, save status and answer grid. At 390 px stack the grid above the question. Use 44 px buttons, visible focus, aria-current="step" on the active item and names like «Задание 2, ответ введён». Update markers on input. On navigation focus the question heading.

Give «Часть 2» a grid button, text field and private photo preview with replace/remove controls. Before «Сдать работу» link skipped items and flag missing written work.

## Priority fixes in app.js

- save() absorbs failures. Retain unsaved edits, offer «Повторить сохранение» and block navigation and manual submission until committed.
- Check r.end before draw() enables input on reload. At expiry lock fields and submit once. Announce one minute remaining and expiry only.
- In report(), send missing score errors to [data-error]. Separate «На проверке» from short-answer totals. Show score (0–3) and teacher comment. Below 3, add «№ 3 · Второй закон Ньютона» to «Личный план» alongside missed topics and retry links.
