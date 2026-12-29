# Inbox R&D · slides 3–4, 17, 32–34, 36

## Prevent duplicate requests

In `inbox/app.js`, link FAQ and tasks to conversations. Normalize `work/app.js` topics «Апелляция» and «Вопрос по задаче» to distinct stable codes. Within `api.update`, check fresh threads for matching source key, topic code and task or lesson ID. On a nonclosed match, keep the draft and offer the existing thread. Exclude general questions.

Teachers answer all queues. The g1 assistant loses reply rights on handoff. Keep family conversations in `family:s1`. Publish only nonsensitive group announcements in `public`. Telegram previews stay local. «Не приду на урок» drafts a request. Leave attendance and grades unchanged.

## Experiment

Two simulated Node clients opened forms before either committed. Serial saves produced two open appeals and two family absence threads, one pair per scenario. A mock transaction guard matching topic text retained one thread and the second draft in each case. Browser concurrency remains unverified.

## Reminders

Recompute on changes and minute boundaries. A persisted queue needs invalidation after rescheduling. Suppress 24-hour deadline alerts after submission unless the latest review requests revision. Skip cancelled lessons. Alert ten minutes before class. All 13 fixed-clock cases passed, including local quiet hours [22:00, 08:00). Hide parent links to `work` and `office` per `app-shell.js`.

## Estimated TCO

One developer reusing the offline shell and storage. Build 24–40 hours including integration and QA, then 2–4 hours/month for template changes and regression checks. First year 48–88 hours, excluding teaching and delivery services.
