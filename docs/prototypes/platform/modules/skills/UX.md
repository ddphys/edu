# Skills UX · slides 20–21, 25–26

## Personal map

Pair the 5×5 physics map with a right-hand topic and plan panel. Caption «Номера тем условные». Derive each learner’s cells from `api.results()`. Explain «· Нет попыток», «× Повторить» after a wrong answer, «~ Закрепить» after one correct answer, «✓ Уверенно» after two consecutive successes. Separate lifetime accuracy from the last three dated attempts. Show the latest error and next step.

## Group review

Place the legend above the teacher table. Keep names pinned. Per topic show «Повторить» among those who tried, plus «Нет попыток» separately. Selecting a cell updates pupil, topic and evidence together. Keep symbols and accessible names with pupil, topic, status and counts.

In `draw()`, restore focus by surface, pupil and topic, plus table scroll. Add «К разбору» before the grid and a return link to the originating cell. At 390 px show the selected title above the compact grid. Announce changes via a persistent polite live region.

## Plan and catch-up

Label topic practice «Назначить тренировку». Show recipient and topic, prevent duplicate pending assignments. Put teacher targets before recommendations. Explain «Решите одну задачу верно».

Honor `params.lessonId` for visible absences. Show «Открыть урок» → «Конспект» → «Домашняя работа». Without a mapped topic ask «Выберите тему» before practice. Without `taskId` offer «Уточнить задание» via inbox. For linked tasks use `api.go('work',{taskId,studentId})`. Read the latest `work/<studentId>.papers[taskId]`. Show «На проверке» or «На доработке». Hide the reminder only when `review.redo === false`. Preserve attendance.