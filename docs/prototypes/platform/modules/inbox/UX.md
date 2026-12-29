# Inbox UX

## Slides 3–4, 17, 32–33

At 1440 px keep the 31% queue beside the thread. At 390 px open the thread first with «К диалогам». Prioritize «Ждёт ответа» for eligible staff and «Есть ответ» for pupils. Show task, waiting time and «У преподавателя» in rows. After handoff keep history readable and disable assistant replies. Assistants cover g1 only. Keep family threads between parent and teacher. Show the group beside «Опубликовать в классе».

In `mount`, match links by source key, taskId and stable topic code. Currently «Пересмотр балла» can reopen «Вопрос по заданию». Keep them separate. Show the task link, reviewer’s comment when visible, author role and reply together. Preserve drafts per recipient when switching. In `faq()` replace «почему вы с ней согласны» with «какой шаг стоит проверить и почему». Offer «Спросить помощника» where assigned.

## Slides 34, 36

Refresh `alerts()` each minute without replacing inputs. Stop the timer on disposal. Flag lessons ten minutes ahead and deadlines within 24 hours. Hide submitted work unless revision is requested. During quiet hours show the resume time. Separate «Предпросмотр Telegram · без отправки» by recipient. Include a parent weekly summary. «Не приду на урок» opens an editable, dated draft. Never change attendance.

## Keyboard and updates

Replace full `render()` on `api.watch` with targeted updates. Preserve focus, caret and scroll. Mark current choices with `aria-current`. Give `.ib-log` `tabindex="0"`, `role="log"` and `aria-label="Переписка"`. Announce only additions. Keep drafts on failure. Focus invalid fields. Check visible focus in both themes.
