# Inbox QA · PDF 3–4, 17, 32–34, 36

## Current result

**31/31 independent tests and 22/22 implementation tests passed**, exit 0, no skips. Node v24.24.0, from `modules`. SHA-256 prefixes at retest — Inbox `fc3734a7c6a4`, shell `0a3d11989891`, database `8b9e2f2b83a9`.

```sh
node --check inbox/app.js
node --check inbox/qa.cjs
node --test inbox/qa.cjs
node --test inbox/tests.cjs
```

The fixture now supplies consent for s1–s3 and explicitly grants s4 via p4 in positive g2 cases. The parent toggle case starts without consent. Linked records have real-shaped submission IDs. No application, authorization or assertion changes for the shell update.

## Office check before remote delivery

**The previously reproduced stale-schedule write is fixed for the tested cases.** No critical failure in the five additional Node regressions. The shell now registers `beforeunload`. Its QA context binds a local EventTarget. All 26 previous tests still run.

```sh
node --test --test-name-pattern="remote delivery|queued student" inbox/qa.cjs
```

- The fixture records executed reads and puts per transaction. Both p1 and s1 open an absence for «Волны» at 12:06. The peer moves lesson L to 13:30. Neither client receives a cache update. In each case the single readwrite transaction reads `office/public`, aborts before reading the Inbox record and stages no writes. The error, new time and edited draft remain visible.
- Each user explicitly updates the draft and retries with the cache still stale. The same readwrite transaction checks Office before reading the destination and writes only that Inbox record and `_history`. One message per scenario retains the added text and only the new time. The pupil transaction also checks the linked consent. Attendance stays unchanged.
- A student submit queued at 12:05:59 and executed at 12:06:00 aborts, preserving existing chat and history. A separate clock jump immediately after the Office check and before the Inbox reducer also aborts without a write. Moving the lesson to g2 after p1 reconfirms aborts, preserving the draft without revealing the other group's title.

HQ should repeat the delayed delivery case using real tabs and native IndexedDB. Node verifies the calls made by the current `database.js` against an in-memory request queue.

## Implementation follow-up

The three failures on Inbox `054279bc6c78` cleared on retest. The missing family queues also cleared.

| Scenario | Verified on the current version |
| --- | --- |
| Move «Волны» from 12:06 to 13:30 under the same lesson ID, then refresh | An outdated absence draft cannot be saved. «Обновить дату в черновике» replaces the time and preserves added text. |
| Close an appeal, create another for the same task, reopen the first | Only one active appeal remains. |
| Two cached forms submit the same appeal | B retains the draft and requests a refresh instead of claiming the thread closed. After refresh, B appends to A's thread. Duplicate absence drafts also recover. |
| p1–p4 each report an absence with linked consent | t1 sees all four family threads. a1 sees none. Each parent sees their task reminder and weekly preview. Revocation before a pupil save blocks the stale write and retains the draft. |

**Page 17 integration.** The inspected `app-shell.js` exposes Inbox in the menu. The student home view in `today.js` has no Inbox thread read or reply indicator. HQ should check the integrated home screen and link answered threads there.

## Verified scope

- FAQ, input limits, escaped text, separate questions and appeals, historical `paperId`, Work return parameters, unknown and ungraded attempt rejection. g1 assistant scope, stale reply rejected after handoff, teacher response, close and reopen. Concurrent replies and draft recovery.
- Teacher announcements, group visibility, personal read state and confirmed withdrawal. Local preview, editable absence, cancelled and started lessons, removed tasks. No writes to grades, XP, attendance or other modules observed.
- Minute transitions at 10 minutes and 24 hours. Local quiet boundaries at 22:00 and 08:00, daytime settings and disable. Latest review, resubmission, seven auto-only problems, photo requirement for `tower`, study cards, family consent and weekly counts.

## Limits and pending HQ checks

The suite runs the classic module with actual shell accounts, roles, escaping and `database.js`. DOM events, clock, independent caches and storage requests are simulated. The Node root uses the full-render fallback. The earlier four-parent and consent-withdrawal probes ran separately in memory.

Verify the integrated file in a browser at 1440 and 390 px, both themes. Check native IndexedDB persistence, role changes, cross-tab updates, focus, caret, scrolling, screen-reader announcements, actual module destinations and outbound traffic. No browser, network or real messaging used here. Owner acceptance remains open.

## Вопросы владельцу

- Как показывать ответ на главной странице ученика — счётчиком или ссылкой на конкретное задание?
- После переноса урока сейчас нужно обновить дату в черновике и повторно подтвердить сообщение. Подходит ли такой порядок?
