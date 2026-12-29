# Desk UX · slides 32–33, 36

## Сегодня

At 1050 px keep the 40/60 split. Left, list today’s lessons by time with group and «Открыть урок». Right, sort family reminders and assignments by deadline. Show pupil, next action, local deadline and status. Add linked queues for «Отработки», «Оплаты» and «На проверку». Below, group «Кого похвалить» and «Что повторить» by lesson using recent attempts. At 390 px stack in reading order.

## Семьи

Keep the roster beside the teacher-only record. Show stage, conversation outcome, post-trial plan and paired next step/time. In `save()`, preserve `closed` through note edits. Offer «Назначить снова» explicitly. Keep «Приглашение», «План семье» and «Уточнить решение» editable. Confirm draft replacement. Label «Черновик · без отправки».

## Поручения

In `click()`, use the selected ID to focus the matching `[data-task]`. Assistant sees g1 assignments only. Require a report for «Передать на проверку». Teacher alone can «Принять» or «Вернуть» with a required reason for returns. Derive acceptance from `staff`. Log actor, time, pupil, task and transition in «Журнал».

## Interaction fixes

Refresh text «Просрочено» each minute and on focus only after the deadline for pending reminders and open/redo assignments. Avoid replacing forms. Saving one report must preserve other drafts. Restore keyboard focus after rendering. Mark active navigation with `aria-current`, announce updates via `role="status"` and associate errors with fields.
