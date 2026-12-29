# Study · Offline R&D

## Design and constraints

Page 18. `study/app.js` links 25 original physics notes, formula references, cards and exam practice by skill. Teachers append cards to `public`. Reveal the answer before rating. For prior interval d, schedule «Не помню», «Трудно», «Помню», «Легко» at 1, max(2, ⌈1.2d⌉), max(4, 2d), max(7, 3d) calendar days from `api.today()`, capped at 365. Guard review count and due date inside `api.update`. Confidence awards no points.

Page 24. Rebuild each pupil’s errors from `api.results()` by module and attempt ID. Offer up to five unresolved items, fewest retries first, oldest first on ties. Only a correct, linked same-skill retry closes its source. A persisted queue saves scans but risks drift because `api.result` commits separately.

## Experiment and recommendation

Two Node mounts mocked `database.js`. One skill 18 retry (4 Ом) showed 12 В as warm-up item two and 8 В alone. One ID kept only the first result. In `prepare()`, use `n = 3 + (seed + tries) % 7` with a stable unsigned hash of the source key. This excludes the original n=2. In memory, solo and fifth both gave 28 В. One error closed, four remained. Duplicate ratings advanced once from 2028-02-28 to 2028-02-29. Verify in real tabs.

## Estimated effort

With the offline shell and one browser, allow 32–48 person-hours to build (12–18 content, 20–30 implementation and QA), then 2–4 hours/month for corrections and regression tests. First year totals 56–96 hours.
