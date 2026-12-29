# Club — design and checks

Slides 22–23, 27 and 36 are adapted to original physics practice. The five-stage port story uses silent inline SVG. Correct answers restore one district and its worked example. The challenge runs once per pupil. Each local Monday begins a three-hit boss. Recent unresolved skill errors come first, then rotating fallback tasks. All 25 IDs follow skills/handoff.md.

## Data and scoring

- Derive progress per pupil from one api.results() snapshot in time order. Only a student can play. No XP reads, writes, seed data, network calls or platform settings.
- Store {week,skills,review} on the exact student key through api.update. A valid existing lineup wins concurrent starts. A rejected write keeps the task or input available. Draft text lives in the current mount.
- Each success emits one deduplicated api.result. Use lock-0 through lock-4 or boss-<Monday YYYY-MM-DD>-0 through -2. Each numerical miss emits try-<uuid> for targeted review. Invalid input emits nothing. No raw answer enters the result.
- Two demonstration points per distinct success in Club. One per distinct skill with a correct external event each local calendar month. Ignore incoming point values. All-time totals sum these seasons. Equal totals share a competition rank. Students compare with fictional rivals. Only teachers see named pupil rankings.
- The city and badges persist because they derive from historical events. The correction badge tracks a subsequent success in a previously missed skill. A boss award requires all three hits within one week. Each printable certificate uses an isolated local frame and escaped name. The exported SVG matches the anonymous preview and contains aggregate counts only.

## Verification from modules

Run `node --check club/app.js`, `node --test club/tests.js`, and the peer suite `node --test club/qa.cjs`. Tests simulate API and DOM behavior. Actual IndexedDB, browser focus, download, print pagination and layout are HQ checks.

For an end-to-end quest, try an invalid value, a miss, then 8, 2, 360, 60, 2.5. With an empty history the result is 10 example points, 5 districts, 3 badges and a printable lighthouse certificate. Reopen the module under another role and verify that teacher selection cannot submit answers. A previously missed skill 25 should start the boss with a 12.5% answer.
