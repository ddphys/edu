# Physics homework · slides 15–17, 24, 33

Teachers assign problems by group and local deadline. Flag late papers. Track XP once per pupil and problem across assignments.

Reuse the answer keys, `grade` and `xpFor` from Homework `physics/data.js`. Homework `work/core.js` was absent. Platform [core.js](../../work/core.js) confirms scoring. Lock correct fields, ignore malformed answers and preview each hint’s cost. Starting with the third error, block retries for 20 seconds after each wrong answer. Revealing the solution yields zero XP. Retry `api.result` with the saved check ID for Study. Practice and photo reviews preserve XP.

Store pen, frame, arrow and text marks in image-relative SVG coordinates per submission. Flattening marks into JPEG prevents undo unless another copy is kept. Append preset comments. Assistants draft for g1 only. Teachers verify the latest paper ID and commit review plus `home:<studentId>` grade history atomically with `api.batch`. Use 0–3 per [handoff](handoff.md) (slide 16 illustrates 0–2). Resubmissions after return preserve prior papers. Route appeals via `inbox` with `{taskId,studentId,topic:'appeal'}`.

## Offline experiment

`node work/qa.cjs` matched 8 tasks, 154 grading cases and 198 XP cases. In-memory reducers rejected duplicate reviews. With synthetic 1,499,999-character photo URLs, `database.js` accepted 19 papers and rejected the twentieth at 30,005,508 JSON characters (limit 30,000,000). Check record size, retain drafts and offer recompression.

## Estimated TCO

One engineer, existing offline shell, eight tasks. Budget 24–40 hours for integration, storage safeguards and desktop QA plus 2–4 hours/month for regression checks and fixes. First year totals 48–88 hours.
