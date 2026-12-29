# Skills R&D · slides 20–21, 25–26

Separate practice progress from assignment completion.

## Map and plan

Use the 25 illustrative physics topics in `handoff.md`. Group visible, deduplicated `api.results()` by pupil and skill. In `app.js`, no history means «Нет попыток», latest error «Повторить», one consecutive success «Закрепить», two or more «Уверенно». Suggest up to three topics, errors before consolidation, newest first within each level. Show teacher targets first.

Give learners their own row. For teachers, separate review counts among participants from unattempted counts per topic. Label each focusable cell with pupil, topic, status and correct/total. Open the last three attempts. Scan chronological events once. Persisted counters would need reconciliation after restore.

## Offline experiment

Node replay used a mock API and two missed «Закон Ома» lessons for one pupil. A correct answer on topic 17 left both targets open. One unrelated success on 18 cleared both. Accepting homework A left both absence cards visible.

## Integration

Read uncancelled group absences from Office (`private:<id>` for learners, `home:<id>` for teachers). Link lesson → Study notes by skill → Work by taskId. Let teachers map missing links. Use the latest `work/<id>.papers[taskId]` submission. Move only its reminder to «На проверке». Reopen on `review.redo === true`, dismiss on `false`. Preserve attendance. For standalone practice, propagate targetId and require matching success. Preserve XP.

## Estimated effort

One developer, existing offline prototype, APIs and content. Build 20–32 h including integration and regression tests. Monthly compatibility checks 2–4 h. Year one 44–80 h.
