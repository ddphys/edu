# Study QA · pp. 18, 24

## Reproduce from modules

```sh
node --check study/app.js
node --check study/qa.cjs
node --check study/tests.cjs
node --test --test-reporter=spec study/qa.cjs study/tests.cjs
```

Node v24.24.0. Syntax OK. Independent checks **21/22**, existing tests **14/14**. The earlier 19/19 run predates the last three checks. SHA-256 prefix of `study/app.js` is `62bc66023e78`. The local `index.html` contains the tested Study script, CSS and Exam script verbatim.

## Open finding · inconsistent synthetic history

For `s1`, seed a failed Exam event `legacy` on skill 18. Add a successful Study event `repeat:["exam","legacy",1]` on **skill 2**. Answer the skill 18 retry correctly and open «Итоги». The summary reports «Все задачи разобраны». Reopening shows «Повторить · 1». No ordinary UI path producing this inconsistency was established.

`errors()` correctly ignores the mismatched skill for closure. `prepare()` reuses its ID. The store deduplicates by module, pupil and ID. `checkAnswer()` compares only correctness. Allocate an unused attempt number and check the stored skill before claiming completion. Preserve history. Run `node --test --test-name-pattern="restored retry" study/qa.cjs`.

## Verified in Node

The harness mounts unchanged scripts with synthetic form events and an in-memory API. The tests calculate answers from displayed values. Exam publishes from 25 simulated completed drills through its own sync code. Work and Office inputs are fixtures.

- **Topics.** All 25 titles match the shared order. 200 numerical exercises, 25 worked examples and 100 graph readings pass. Exam routes preserve skill. Lesson links filter by group, topic and cancellation.
- **Cards.** Reveal precedes four confidence choices. Checked overdue priority, leap day, year rollover, 365-day cap, due dates across remounts, rejected writes and competing ratings. No outcome or XP change for confidence. Separate teacher drafts survive topic changes. Concurrent publications preserve both cards and unrelated fields. Text is escaped.
- **Errors.** Five-item limit, fewest retries then oldest, failure recovery, one-source closure, pupil isolation and conflicting saves pass. A solo retry and slot five share the prompt and ID. «К конспекту» works after two consecutive rounds.
- **Integration.** Exam 3, 14, 18, 19 and 24 pass. Exam 19 now checks parallel resistance and 24 checks photoelectric energy. Regular topics retain series and energy ratios. All eight Work calculations, both exact link formats and filter clearing pass. Correct `tower-10` archives delayed `tower-2` while `tower-11` remains open.

## Pending with HQ

Run offline in a browser at 1440 and 390 px in both themes. Verify keyboard focus, announcements, readable plots, real IndexedDB reload, simultaneous tabs and role changes during saves. The shell exposes Study to students and teachers. Direct parent and assistant mounts tested guards only. No browser, database migration or owner acceptance was tested.

## Вопросы и ответы

**Когда вернётся новая карточка?** После «Не помню» через день, «Трудно» через два, «Помню» через четыре, «Легко» через семь. Самооценка не приносит баллов.

**Что будет с исходной ошибкой?** После верного повтора она перейдёт в «Исправлено». Исходная попытка останется в истории.

## Вопросы владельцу

- Сейчас новую карточку сразу видят все группы. Нужен ли преподавателю выбор группы перед публикацией?
- Если пять первых ошибок относятся к одной теме, оставить их в одной разминке или чередовать темы?
