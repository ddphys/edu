# Student experience

## XP rules

Course settings in the editor control scoring per course.

- Difficulty 1–5 defaults to 5 / 10 / 20 / 35 / 50 XP. Missing difficulty defaults to 2. The exact value field overrides it.
- Subtract 20% of base value per error and 25% per hint. Penalties add and round to whole XP. A hint costs 1 XP on a 5 XP problem and 3 on a 10 XP problem.
- Solving independently earns at least 25% of the value. “I don't know” earns zero.
- Attempts are unlimited. Starting with the third error, every wrong submission triggers a 20-second cooldown.
- Problems show current value, hint cost on the hint link and a breakdown after solving (e.g. 20 − 5 for a hint − 4 for an error). Select header XP for the rules. The total covers all courses.
- The gear beside the theme switch has a hide XP checkbox. It hides prices, penalties and totals on student pages while scoring, progress and attempt logs continue unchanged.

All types share these rules. Errors depend on the problem.

- One number field counts a wrong number as one error.
- Multiple number fields lock correct entries. Each wrong submission counts once regardless of incorrect field count.
- Single choice marks and disables rejected options. Trying every option can solve the problem but costs 20% per error with cooldown from the third.
- Multiple choice requires the exact set. Any other set counts once. Individual mistakes stay hidden to discourage guessing.

### Number checks

Ignore spaces even inside numbers (`1 000`, `- 6`). Accept hyphen, minus and dashes (`-6`, `−6`, `–6`, `—6`) and either decimal separator (`2.5`, `2,5`). Nonnumeric input such as `8 m/s` prompts for a number. Invalid input, empty answers and missing selections cost neither errors nor XP.

## Problem layout

The statement, field and single submit button take priority. Hint, give-up and photo links sit quietly below. A small value appears right of the title. The correct answer and explanation appear only after answering or giving up. Previously solved problems collapse to clickable rows such as “1. Flight time · +5 XP”. Newly solved ones stay open for review.

### Printing

The print link under homework opens all lesson statements, diagrams and options without inputs, hints or solutions. Print to paper or PDF. Work in a notebook and submit online using the lesson address at the bottom. Printouts always use the light theme.

## In-video questions

Playback pauses for a choice overlay at the configured time. Enter a timestamp (`1:35` or `95` seconds), question, choices, correct option and post-answer explanation in the editor.

- Questions award no XP.
- Answered questions do not recur during playback. Rewinding can show skipped questions again.
- At the end, retry wrong and skipped questions once each. Skipping a retry consumes it. Then show the correct count.
- For videos with questions, use the fullscreen control below the player. It expands the entire block so questions stay visible without exiting fullscreen. Native player fullscreen is disabled. On iPhone the block fills the browser window.
- Responses use question positions within the lesson. Reordering published questions or removing one in the middle assigns old answers to different questions.

## Progress

`localStorage` key `edu-progress-v2` stores progress per course only on this browser and device. Clearing browser data erases it. The course page and lesson homework remind students. `edu-settings-v1` holds personal settings including hidden XP and survives a progress reset. Solution photos use IndexedDB.

When storage is full or blocked, the current tab still credits answers. A warning above the page offers retry and backup download. Each action rereads progress and changes only its own problem. Two tabs on one course see each other's updates immediately without overwriting unrelated work.

**Attempt log** `edu-attempts-v1` records each wrong and correct answer, hint, give-up and time the problem was visible. It affects neither XP nor grading and survives progress resets. Until a server exists it stays in the student's browser, invisible to teachers. See `docs/work-on-errors.md` for future review.

On first opening the new site, single-course `edu-progress-v1` data migrates automatically to the course selected for legacy progress under site and course list settings. The old key remains as a backup.
