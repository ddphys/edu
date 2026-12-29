# Family UX · slides 30, 33, 35

## Report

At 1050 px keep the sheet left and current payment, consent and poll right. At 390 px stack them and link to «Управление согласием» beside the name. Parents see only `user.child`. Teachers select one visible pupil and read consent and replies.

Group «Неделя» and «Месяц» with `aria-pressed`. Announce date changes through `role="status"`. Above the rows, show «Что получилось» and «Что повторить». Compare the same skill over equal elapsed periods with counts. Without attempts show «Нет попыток» and omit comparisons. Link «Доработать» to the relevant homework row and show its deadline.

In `sheet()`, replace «0 из 0» with «Нет отметок» or «Нет заданий». Distinguish scheduled lessons and ungraded work from absences and failed attempts. Label exports «Скачать HTML» and «Печать / PDF». Recheck parent consent before either action. Export only the selected sheet. Label the live balance «Оплата на сегодня» and pass the same pupil to `ledger`.

## Parent actions

Before consent, show the child, purpose, storage and «Дать согласие». Confirm withdrawal with retention details and «Отмена». On revocation close the report, clear drafts and focus the consent heading. HQ controls child access.

In `survey()`, name the current month even beside historical reports. Label 0 «Точно нет» and 10 «Обязательно». Show «Готовность рекомендовать» after submission.

Replace `api.watch(render)` with targeted updates preserving focus, draft and caret. Restore focus after period changes. Test keyboard navigation during remote updates in both themes.
