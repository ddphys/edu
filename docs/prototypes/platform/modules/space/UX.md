# Физика в 3D · slides 10–11

## Screen

At 1050 px, place «Куб» and «Призма» above a 55/45 split. On the left, use an original SVG with dashed hidden edges, labelled midpoints K, L, M and camera controls. On the right, stack the task, ordered path, edge buttons, «Шаг назад», «Подсказка» and «Проверить сечение». At 390 px, stack the board above the controls. Keep feedback below the primary action.

Drag to rotate. Click a midpoint to extend the path. Preview closure with a dashed line. Accept either direction. Fill a correct section with translucent blue and focus the pressure field. Show area in см². Ask «Штамп давит на плиту перпендикулярно её поверхности с силой 78 Н. Найдите среднее давление в кПа».

## Priority fixes in app.js

1. On the cube, try K → L. Ring the first error and explain «Шаг 2. Точки K и L не лежат на одной грани». Offer «Исправить» to call `change(path.slice(0, check.bad))` before highlighting a valid next edge. `choose()` currently appends after the error.
2. Preserve a live status node across `render()`. Announce steps, hints and verdicts. Support arrow rotation, visible focus and Enter/Space on named edge buttons. Include selection order in accessible names.
3. On save failure, keep the draft, offer «Повторить сохранение» and defer switching solids until retry succeeds. Teachers select pupil and solid, inspect saved path, verdict, attempts and submitted pressure, and rotate without editing. Show «Ученик ещё не начал построение» for an empty path.
