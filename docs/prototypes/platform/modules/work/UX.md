# Work · UX review

## Assignment and checking (15, 24, 33)

Keep group, problem and local deadline above «Выдать группе». Label the queue by group, pupil, due time and review status. Show «На проверке» first. Only teachers publish grades.

At 1050 px place the problem and answer left, notebook right. Stack at ≤800 px. In `render()`, separate answer and submission states. Show «Решено» for correct `!t.attach` tasks even without a photo. For «Бросок с башни» show «Прикрепите фото решения».

After «Проверить», announce feedback via a persistent `role="status"`. Refocus the first incorrect field, preserving correct parts. Show each hint’s `xpFor` cost before revealing it. Confirm «Открыть решение за 0 XP». Keep source keys and cooldown. Await `api.result` once per valid check using a stable attempt ID. Link «Мои ошибки» to `study` with `{skill,view:'errors'}`. Retries there never change XP.

## Photo and review (16–17)

In `change()`, clear the previous photo immediately on replacement. Disable submission until the current read succeeds. Ignore stale callbacks. Preserve the preview across hints and checks.

In `paper()`, enlarge the photo alongside the rubric. Save each attempt’s marks in relative image coordinates. Offer «Перо», «Рамка», «Стрелка», «Подпись», «Отменить», arrow-key positioning, Enter to place and a text list of marks. Append «Не хватает обоснования» without replacing typed feedback.

Group 0–3 radio buttons separately from XP. «Вернуть на доработку» keeps dated marks, score and comment visible above «Сдать повторно». Keep newest attempts first. Beside each grade open «Оспорить оценку» via `inbox` with `{taskId,studentId,topic:'appeal'}`.
