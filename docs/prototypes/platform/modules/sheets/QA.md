# Sheets QA · pp. 5–8, 13

Node 24.24.0 · SHA-256 prefixes `app.js D3CAB49851F4`, `qa.cjs 44D204BA500D`. Run from `modules`.

```text
node --check sheets/app.js
node --check sheets/tests.cjs
node --check sheets/qa.cjs
node sheets/qa.cjs --strict
node --test sheets/qa.cjs sheets/tests.cjs
```

All syntax checks passed. The independent suite passed 15/15 and the module suite passed 17/17, 32/32 combined with no skips or TODOs. The harness runs the real module with simulated DOM, time, storage and notifications. It deliberately supplies unfiltered public records so a host filter cannot mask a module regression. No browser or persistent database was used.

## Group isolation

- **Frozen snapshot.** The teacher preview named 10 А. The only published fields were `{group:'g1',i:0,ink,red}` with coordinates only. Later strokes, typed content, attempts, help state, names, IDs and times stayed out. s2 opened both layers. Existing and newly mounted s4 views had no board control or shared geometry, including after withdrawal. Two separate in-memory negative controls injected a button or a red path into the g2 view. Each failed the exclusion assertion as expected.
- **Replacement and withdrawal.** Publishing for 10 Б closed the previous g1 presentation. The old teacher projector and g1 assistant showed «Показ завершён». The pupil returned to their own sheet. s4 opened g2, then retained the original correction on task 3 after withdrawal. The module suite also covered reverse replacement, same-group refresh and missing or invalid group IDs.
- **Storage probe, separate from the 32 tests.** Ran `database.js 15E372E5A6C4` in Node with read-only synthetic rows and valid fictional consents. Both `api.get('public')` and cross-module `api.read('sheets','public')` returned matching snapshots for enrolled pupils, a1 for g1 only, and t1 for both groups. Parents and out-of-group users received no snapshot. Missing or unknown group records reached only t1 at this layer. The UI rejects unscoped boards.
- **Host detail for HQ.** Denied reads omitted `board` and preserved an unrelated field. The handoff proposed `board:null` on denial. Successful withdrawal stores an explicit null. Keep these cases distinct when integrating other readers.

## Findings for integration

- **Rejected page write.** A failed stroke at y=240 remained visible, blocked a task switch and survived after «Повторить». A second rejected stroke at y=280 disappeared on disposal before retry. The first stroke survived. The queue lives in memory. `app-shell.js` disposes on navigation or role change. Recommend a shell exit guard for pending or rejected saves and a visible retry before leaving.
- **Projection.** Publishing now keeps the teacher on the anonymous view. Withdrawal hides the sheet until explicit exit. Inspect both layers for handwritten identifiers before sharing.
- **Parent access.** A direct parent mount showed only the linked pupil's sheet, read-only, without a board control. `app-shell.js` routes parents only to family, ledger and inbox.
- **Resolved.** On `A82D67427688`, rejecting only `api.result` left a solved page without its event after remount. On the tested revision, retry in place and reopening on task 3 both recovered the original task 1 ID. A second remount kept one try and one event. Further ink saved during the outage. Use `tries[].at` for attempt time. The host stamps delivery time on the result, 45 s later in the replay simulation.

## Verified in Node

| Area | Evidence |
| --- | --- |
| Notebook | 720 × 520 SVG grid, scaled coordinates, coincident blue and red strokes, red-only erasure, cancelled and confirmed clear, saved draft and ink on remount. Both undo cases from `RD.md` now preserve stroke IDs and order. |
| Class | Opened all 4 × 3 pupil/task pairs and restored focus to the grid control. Assistant saw g1 only. An inactive request showed 01:05 waiting versus 01:17 elapsed. Resolution updated the help action without replacing focused input. |
| Attempts | 3, 1,5 and 25 solved the tasks with skills [1, 2, 1]. Unit-bearing input added no try. Wrong then correct earned 0 then 1 practice point. Simultaneous correct submissions credited once. Elapsed time froze at 01:07 including a minute away. |
| Sharing failures | Failed publish kept preview. Failed withdrawal kept the active snapshot live for the intended group. A successful retry cleared it. |
| Cleanup | Mount disposal removed listeners, interval and watch subscription. |

## Pending for HQ

1. Open the built `file://` app in real tabs. With consent enabled for both groups, repeat replacement, withdrawal and re-entry. Check IndexedDB persistence after restart, two-way updates, focus fallback without BroadcastChannel, role switches and failed-save navigation. Measure red stroke release to remote display. The proposed p95 in `RD.md` remains unmeasured.
2. At 1440 and 390 px in both themes, check clipping, zoom, contrast, keyboard focus, pen and touch capture, cancellation and eraser alignment. Verify projector transitions and withdrawal with fictional handwriting.
3. The reference also shows shapes, connection indicators and task levels. These are outside the tested module brief. Page 13 informs the class overview. Video calling is excluded by `CONTRACT.md`.

## Вопрос владельцу

- Нужно ли вычитать перерывы из времени решения? Сейчас отсчёт идёт от первого открытия до первого верного ответа, даже когда ученик ушёл с листа.
