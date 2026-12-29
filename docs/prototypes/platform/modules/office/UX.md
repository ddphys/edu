# Office UX · slides 2–4, 25–26, 33

## Две недели

Lead with the student’s next lesson or «Как догнать» and «Задать вопрос». Place «Сегодня», ±14-day controls and teacher group filter above lessons and confirmed consultations grouped by day. At 1440 px align time, topic/group and text status. At 390 px stack in that order. Show old → new time after rescheduling. Keep «Отменён» visible.

Teachers expand a lesson for attendance, HTTPS recording and «Перенести». Confirm cancellation with group and date. Group mark buttons under each pupil’s name using fieldset/legend.

## Ученики и группы

Teachers filter by group, add pupils/groups and archive or restore pupils. Preview «Имя;Группа» CSV additions, duplicates and row errors. Export active rows only. Show the one-use code beside its pupil after issuance. Label redemption «Проверить код в деморежиме».

## app.js fixes

- `missed()` → `act()` passes the first pupil’s `sid` for every teacher row. Pass `p.id` as `studentId` and link the matching `taskId` when available. Order «Запись или примеры» → «Конспект» → «Домашняя работа». Hide the reminder only after matching homework completion. Retain attendance history.
- `consultations()` offers past slots. Recheck local time on creation, request and confirmation. Offer «Подать заявку» once per pupil per slot. Show «Ждём подтверждения», then «Вы записаны» or «Занято». Keep atomic teacher confirmation.
- `run()` and `api.watch` rebuild forms. Patch changed rows, preserve drafts after blur and restore keyboard focus. Set `aria-current` on the active section. Announce saves through persistent `role="status"`. Check focus visibility in both themes.
