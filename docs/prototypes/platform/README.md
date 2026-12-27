# ddphys classroom prototype

Open [index.html](index.html) directly in Chrome or Edge. The student and teacher share one browser’s demo state. No build, server, account, API calls or external fonts are needed. Use fictional data only. Reset demo clears this file’s state. If storage is blocked, changes last for the session.

## A two-minute walkthrough

1. Choose **Teacher → New lesson**. Give it a distinctive title, select group 10A and **Tower only**, choose a deadline and publish.
2. Choose **Student**. Open that assignment and start. Try 3 seconds, open one hint, then enter 2.3. The demo awards 20 − 4 − 5 = 11 XP.
3. Choose **Use sample → Send for review**. Switch to **Teacher**. Add a pin on the notebook, choose 2/3, add a comment and save. The next pending work opens automatically.
4. Choose **Student → Latest feedback**. The score, pin, comment and unchanged 11 XP are visible. Submit a corrected photo to reopen the queue.
5. Try **Classes** for search and chapter navigation, or **Experiments** for two unscored physics activities.

## What exists

[Current main](https://github.com/ddphys/edu/tree/fda805bbfb90a200378245febc5d7d45f091b1eb) has a course catalog, lesson lists, recordings, homework, automatic grading, hints, local progress, photos and a draft editor. [PR #55](https://github.com/ddphys/edu/pull/55) proposes invitation accounts, roles, PostgreSQL, content revisions, task state, a journal, attachments and teacher APIs. It leaves the default Vercel build on browser storage. This prototype is independent of that PR and contains no server credentials.

| Area | Working in this file | Simulated or pending |
| --- | --- | --- |
| Home | Next assignment, due dates, class and latest reviews | Relative dates and example class |
| Course and lessons | Familiar blue poster, lesson order, notes, progress, recording and homework links | Two demo lessons and teacher-created sets |
| Homework | Number, multipart and choice grading, progressive hints, cooldown, reveal, corrections and marked photos | Local answers and files. No private grading service |
| Classes | Schedule, topic search, chapter seek, play/pause, classroom poll and exit | Teaching previews and live room. External recordings need a real URL and internet |
| Progress | Topic feedback, next practice, earned XP, rank and rewards | Fictional comparison group. No cross-device history |
| Groups | Add groups, generate and open a local invitation, view submission status | Invitation works in the same file and browser profile. No authentication or delivery |
| Photo review | Queue, numbered pins, keyboard placement, score, comments, next and resubmission | Sample 0–3 scale and read-only saved reviews |
| Editor | Title, notes, recording, assignment from eight existing tasks, group and deadline | No new problem authoring or production publication |
| Experiments | Two interactive, independent investigations | No grades, telemetry or credit |

The user brief supplied the platform requirements because the linked Claude artifact was unavailable. The deployed catalog omits the demo. Exercises, figures, hints, answers, tolerances and solutions come from the repository’s original demo course. The interface uses English and preserves source text in exercises. Font and KaTeX notices are embedded.

## Ten experiments

| Idea | Student benefit | Effort | Inexpensive first check |
| --- | --- | --- | --- |
| **1. Predict the landing** · built | Discover when complementary angles give equal ranges | Low | Commit to 30°, 60° or a tie, overlay both paths, then raise the launch point |
| **2. Break the solution** · built | Find the assumption behind a shortcut | Low | Scrub a tower launch to twice the ascent time and compare height with ground level |
| 3. Missing photograph | Infer acceleration from spacing | Low | Fill one gap in an equal-time sequence of positions |
| 4. Freeze at the apex | Separate velocity from acceleration | Low | Place the two vectors before revealing them |
| 5. Moving observer | Change reference frames mentally | Medium | Toggle between stationary and moving cameras on one launch |
| 6. Two crossings | Interpret both roots of an equation | Low | Slide a height line and mark both crossing times |
| 7. Gravity switch | Isolate the effect of gravity on a trajectory | Low | Compare the same launch at 5 and 10 m/s² |
| 8. Energy detective | Test conservation of energy | Low | Identify an impossible frame from three pairs of energy bars |
| 9. Reverse the launch | Reconstruct initial conditions | Medium | Infer the velocity vector from three timed positions |
| 10. Clear the wall | Reason about competing height and range constraints | Medium | Adjust one launch angle to clear a barrier and hit a landing zone |

The first two let a student make a testable claim, observe the counterexample and change one condition. Their inputs are separate from the graded exercises.

## Development order and open decisions

Start with the private, invitation-only assignment → upload → review loop against PostgreSQL. It tests group visibility, revision history, ownership, student feedback and repeat submissions before adding analytics. The prototype uses course task IDs for progress across assignments, so repeating a task cannot award XP twice. Photo marks and unscored corrections never alter XP.

Decide whether to accept PR #55 and where to host private material, how to handle late work, photo retention and revised scores, and whether resets may affect the ranking. Choose a homework layout after trying the separate comparison. Neither the example score scale nor group ranks represent an approved school policy.

## Checks

Offline desktop Chrome at 1440 × 900 and 390 × 844, light and dark. The role walkthrough checked 35 screens per configuration, including automatic advancement, the exact feedback pin, unchanged XP and reload. Extra checks covered both lessons, invitations, search, the live-room poll, recording links and seeking, skipped-task practice, and both experiments. No horizontal page overflow, failed images, unexpected HTTP requests or console errors in the final walkthrough. Physical phones, real media providers, concurrent accounts and deployment remain untested.

[Student home](evidence/home-1440.png) · [Teacher review](evidence/review-390.png) · [Student feedback](evidence/feedback-390.png) · [Experiment](evidence/experiment-1440.png)
