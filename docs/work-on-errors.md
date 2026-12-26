# Mistake review plan

Use AI to infer why students answer incorrectly and choose practice problems.

## Decisions and stages

Only teachers see responses and analysis. Students receive assigned problems without logs or reasons. The browser collects events temporarily. Analysis and recommendations run on the server. Defer cross-device progress until the server provides it.

### Stage 0 · Collection complete

Previously only error counts survived. `src/api/attempts.js` now logs every raw submission (wrong, correct or unparseable, e.g. `8 m/s`), hints, “I don't know”, visible time before each action and progress resets. Resetting never erases the log.

Until the server exists, `edu-attempts-v1` stays in the student's browser, invisible to teachers. Clearing browser data or changing phones loses access. Time counts only while the tab is open and the problem visible. Students may work on paper or leave, so cap each interval at one hour.

### Stage 1 · Server required

1. Send events to an `attempts` table with the same fields.
2. Upload accumulated browser history at first sign-in to preserve earlier work.
3. Never serve logs to students.
4. Show teachers difficult problems per student (more errors, long thinking time, giving up) and frequent wrong answers per problem across the group. Many identical errors point to a problem or teaching issue.

### Stage 2 · AI analysis requires the server

Supply the statement, correct answer, worked solution, grading criteria (already in editor), ordered attempts with times and hints, and any attached solution photo. A photo can reveal more than a number.

Require structured output for storage and analysis. Return one cause from the list, high/medium/low confidence, missing skill from stage 3 and one or two sentences locating the error for the teacher.

Draft causes for teacher approval include inattention, arithmetic, sign or direction, units and SI conversion, order of magnitude, rounding, wrong formula or law, misreading, answer format, guessing and indeterminate.

Use server rules first to save AI calls.

| Difference from correct answer | Likely cause |
| --- | --- |
| Sign only | Sign or axis direction |
| Factor 10, 100 or 1000 | Order of magnitude or prefixes (kilo, milli) |
| Factor 3.6, 60 or 3600 | Unit conversion (km/h and m/s, minutes and seconds) |
| Factor 2 | Missing or extra ½ |
| Otherwise correct with different precision | Rounding |
| Swapped fields | Inattention |
| Parse failure | Format, e.g. units in field |

Analyze after completion only. Cache by problem and wrong answer across students, especially for common errors. Compare with 50–100 mistakes labeled manually by the teacher. Exclude low-confidence results from recommendations until teacher confirmation.

### Stage 3 · Selection and assignment require the server

1. Catalog skills such as axis projections, unit conversions, velocity graphs and Newton's second law.
2. Tag each problem with one to three skills in the editor.
3. Use cause and skill to select unsolved problems targeting that skill.
4. If none exist in the course, AI drafts one. Require teacher approval in the editor before any generated problem reaches students.
5. Present a separate list without reasons.
6. Repeat practice on the same skill after 1, 3 and 7 days until solved without mistakes.

## Teacher decisions pending

- Approve or revise stage 2 causes.
- Tag skills manually or confirm AI suggestions.
- Assign selections automatically or require teacher review.
- Decide whether to analyze photos.
- Resolve personal data handling. The plan sends answers without names or email and hosts the server in Russia (152-FZ).

Until the server exists, collect only. Upload accumulated logs at first sign-in.
