# Club QA · pages 22–23, 27, 36

## Verified offline · 2026-12-29

Node v24.24.0, from `modules`. SHA-256 prefixes for the checked files are `A43FCB864841` (club/app.js) and `A172C6B11DC5` (club/style.css). The earlier HTML was stale. The 15:37:52 local build includes both checked sources and the revised victory check.

| Command | Result |
| --- | --- |
| `node --check` on `club/app.js`, `club/tests.js`, `club/qa.cjs` separately | 3 passed |
| `node --test club/qa.cjs club/tests.js` | 19/19, including 10 independent checks |
| `node club/qa.cjs --bundle` | 11/11, including a read-only source and CSS match in `index.html` |
| `node --test club/qa.cjs` in separate processes with `TZ=Asia/Yekaterinburg` and `TZ=America/Los_Angeles` | 10/10 in each |

`qa.cjs` mounts the unmodified classic script with a simulated DOM, local dates, deferred writes, an in-memory API and intercepted exports. It does not run the full HTML or use the browser database.

## Regression reproduced in app.js D4800CDFD72B and fixed in A43FCB864841

Run `node --test --test-name-pattern="partial history" club/qa.cjs` from the modules directory.

With only the successful event `boss-2026-12-28-2` for s1, the earlier boss showed 0/3 yet Awards issued a «Громоотвод» certificate. The test reached the print stub. This synthetic incomplete history was never observed in normal play. The revised `score()` requires all three distinct hits for that pupil in one week. A completed earlier week still earns a certificate.

## Evidence and recommendations

- Season and ranking — a lock and two distinct external skills gave 4 points and shared third place with «Нейтрон». A repeated skill and incoming 99-point values added nothing extra. At local New Year the score reset to 0. A new success on the same skill gave 1 for January and 5 overall. Club attempts sent 0 or 2 practice points, with no XP field. Only the pupil key received lineup writes.
- Roles — `app-shell.js` allows students and teachers subject to consent and module availability. Students saw aliases. Teachers could switch pupils and had no answer form. Direct mounts limited the parent to s1 and showed the assistant no results. These two direct mounts are outside normal shell navigation.
- Quest — two misses followed by 8, 2, 360, 60 and 2,5 unlocked one district per answer, 10 points and three badges. The fifth solution stayed hidden while locked. The lighthouse certificate appeared only after 5/5. Six distinct successful skills earned «Кругозор». A repeated fifth skill did not.
- Boss — all 25 seeded errors selected the corresponding skill and accepted independently calculated answers. Use `skills/handoff.md` for the current order. The six-skill limit in `RD.md` is obsolete. A rejected start was retryable. The weekly lineup survived remount and New Year. Monday reset progress to 0/3 and preserved the earlier victory.
- Exports — the two print documents contained the escaped selected name and the earned title. A simulated print failure surfaced an error. Switching pupils detached a pending print. The decoded SVG matched its preview, contained aggregate counts and omitted the fixture names, IDs, group and attempt text.
- Saves — malformed input emitted no attempts. A rejected answer retained its draft. An unrelated refresh kept the same field and open hint. Remote progress invalidated stale submissions. Concurrent starts retained the first committed lineup. Simultaneous hits shared one event ID and the fake store deduplicated them. Cleanup removed listeners, and a late commit left the disposed panel unchanged.

## Pending HQ checks

1. Recheck `--bundle` after rebuilding. Open the local HTML as student and teacher. Verify role changes, consent, hidden routes, reload and cross-tab submissions against actual IndexedDB.
2. Inspect 1440 and 390 px in both themes. Check keyboard focus, caret, open hints, status announcements, long names, the five district controls and the final map.
3. Verify both print previews contain just one named certificate on one page. Cancel and retry. Save and reopen the anonymous SVG locally. No actual printing, download or browser interaction occurred here.

## Вопросы владельцу

1. Оставить квест одноразовым или открывать пять замков заново каждый сезон? Сейчас город и грамота сохраняются, повторно заработать 10 баллов в новом месяце нельзя.
2. Достаточно ли верно решить любую задачу по тому же навыку или нужно вернуться к конкретной задаче? Сейчас после двух промахов подряд по одной теме первый верный ответ даёт одно исправление.
3. Нужна ли отдельная награда за место в сезоне? Сейчас грамоты выдаются за квест и победу над боссом. Ученик соревнуется с вымышленными участниками.
