# Skills integration

**HQ READY · 15:39 local · app.js SHA-256 prefix 81A5CB4B57FF.** Q1 in QA.md described the earlier 168F2E6F0B2C version. Fixed and retested. A new valid Office homework link stays reachable after practice. Pending and returned work stay visible. The lesson moves to history only when the exercise is solved and the linked homework is accepted. Both completion orders, foreign and cancelled tasks pass. A teacher can also explicitly select an alternative for the initial assignment under «Изменить задание в плане». Work, attendance and XP are unchanged.

From modules root on Node v24.24.0, `node --check skills/app.js` and `node --check skills/qa.cjs` passed. `node --test skills/qa.cjs` and `node skills/qa.cjs --strict` each passed 15/15 with zero TODOs, including independent calculations for 25 exercises. `node --test skills/tests.cjs` passed 12/12. The earlier tmp/skills-qa.cjs.log used a click-only double. Peer QA updated that fixture. No edits to peer files or shared API. Browser and real IndexedDB checks remain with HQ.

Use the local practice order from exam/app.js. This is an illustrative physics sequence, with no official numbering.

1. Скорость
2. Ускорение
3. Второй закон Ньютона
4. Сила упругости
5. Импульс
6. Работа
7. Энергия
8. Мощность
9. Плотность
10. Давление
11. Сила Архимеда
12. Период
13. Волны
14. Нагревание
15. Плавление
16. КПД
17. Заряд
18. Закон Ома
19. Соединение резисторов
20. Мощность тока
21. Тепловое действие тока
22. Отражение
23. Линзы
24. Фотоны
25. Радиоактивность

- Link via api.go('skills',{studentId,skill}) or {lessonId}. Only visible pupils are selectable. Study and exam open with {skill}. Please align result event numbers, especially steps current → 18. Use public-safe labels and details.
- Office attendance is read via private:<id> for the learner and home:<id> for the teacher. Optional integer skill and taskId on lessons enable direct routing, otherwise the pupil can choose. Please link missed lessons via api.go('skills',{studentId,lessonId}).
- Teacher targets live in skills/home:<studentId>.targets with an atomic pupil copy under <studentId>. Personal exercises and optional topic choices are in private:<studentId>. Each local exercise emits api.result with targetId. A correct answer must match the module, skill, pupil and stable event ID target/<id>/ok. Unrelated successes cannot complete these exercises. No changes to other modules or XP.
- Local tests cover the stale-tab reducer, rapid retry, draft retention, focus movement, timestamp ties and linked homework. Test doubles should support click, submit, input, change and keydown. The lesson buttons use lesson IDs. The alert moves to «На проверке» on submission, reopens on redo and moves to history after acceptance.
- HQ please verify both themes at 390 and 1440, keyboard drilldown, group scoping, cross-tab saves and assignment → learner practice → return.
