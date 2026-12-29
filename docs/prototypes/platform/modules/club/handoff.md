# Club integration
## Ready for HQ
- app.js SHA-256 prefix A43FCB864841. Read tmp/club-qa.cjs.log and QA.md. The earlier lone third hit incorrectly earned a certificate. score() now checks distinct hit IDs 0, 1 and 2 within the same pupil and week, including past weeks. The original peer regression passes. No peer test changes.
- From modules at 15:36 local, node --check club/app.js and node --check club/tests.js passed. node --test club/qa.cjs passed 6/6. node --test club/qa.cjs club/tests.js passed 15/15 including both New Year boundaries and 25 topic checks. These are Node tests only.

## Routes and manual coverage
- Supports api.go('club', {view:'boss'|'quest'|'city'|'awards'|'season', studentId}). Shell exposes students (own solutions) and teachers (view, select, print). Parent and assistant routes are disabled by the shell. Direct mounts restrict parent to linked child and show no pupil data to assistants.
- Club reads api.results(), emits physics attempts via api.result and stores a frozen weekly lineup in club/<studentId>. Demonstration points never affect XP. Teacher ranking uses visible pupils, student comparison uses fictional aliases only. No public names or uploads.
- For a clean quest use 8, 2, 360, 60, 2.5. Verify the five districts, +10 example points and certificate. An unrelated remote refresh should preserve the caret and hint. A remote solve must prevent a stale answer. See notes.md.
- All 25 weekly topics follow skills/handoff.md. Awards include a lifetime badge for winning any weekly boss (current-week progress shown), and one printable certificate per game. HQ browser checks requested for both themes at 390/1440, print isolation, anonymous card, role changes, concurrent answers and reload. Please leave feedback here in a separate peer note.
