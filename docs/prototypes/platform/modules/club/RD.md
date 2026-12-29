# Club offline study

## Prototype adaptation of slides 22–23, 27 and 36

Replay visible `api.results()` per pupil. `database.js` deduplicates by module, pupil and event ID. Each calendar month, count two demo points per unique successful lock or boss hit and one per distinct skill answered correctly elsewhere. XP stays unchanged. Reserve named rankings for teachers. Show students fictional rivals.

Freeze three distinct physics drills when the pupil starts the weekly boss via `api.update`. Prioritize unresolved errors, then rotate fallback drills. Disclose coverage of skills 1, 2, 3, 6, 8 and 12 only.

Derive badges from corrections and milestones. Map consecutive locks to five districts. Unlock named certificate printing after five locks. Export anonymous SVG totals only.

## Experiment

Node tests of `club/app.js` functions `pick` and `score` selected skill 6 and skipped unsupported 25. Five locks, three hits and two correct answers elsewhere on skill 6 yielded 17 points despite duplicate hits.

Replaying this synthetic history across local dates reset points on 1 February 2026 and hits on Monday 2 February. All five districts stayed open.

## Trade-off and cost

Group one `api.results()` snapshot by pupil before ranking. Persistent counters reduce reads but risk drift after retries. Test concurrent submissions and print isolation in-browser. Align handoff with `app-shell.js`, which excludes parents and assistants from Club.

With the existing shell, four fictional pupils, eleven tasks and desktop QA, budget 24–40 person-hours to build plus 2–4 monthly for content and regression checks. First-year total is 48–88 hours.
