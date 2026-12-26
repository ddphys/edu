# Hide XP

Students can hide prices, error and hint deductions and totals. Keep calculating and storing XP normally. Teachers retain full visibility.

## Owner decisions, December 2026

1. Label the checkbox simply “Hide XP”. Do not tell students that scoring continues or teachers can see it. Never falsely claim scoring stops.
2. Show teachers who hides XP. Let them filter future rankings to everyone or only students with visible XP.
3. Start before the server exists. Save locally through `api` so the setting can move to profiles without page changes.

## Stages

1. Site switch and browser storage complete. Gemini wrote the code. Opus ported and checked it.
2. Server profile, teacher indicator and ranking filter await the [backend](../STATE.md).
3. Ask about XP during first sign-in onboarding once accounts exist.

## Stage 1 specification

In `src/api/index.js` document and add `getSettings()` → `{ hideXp: boolean }` (default `hideXp: false`) and `saveSettings(patch)` returning saved settings. In `src/api/local.js` use the progress `kv` and `localStorage` key `edu-settings-v1`. Default on missing or corrupt values. Preserve settings across course resets.

In `src/store.jsx` load settings alongside progress and expose `hideXp` and an immediate update action without reload. Change display only. Keep scoring, penalties, cooldowns, progress and `src/api/attempts.js` bit-for-bit identical.

Place a settings gear (`aria-label="Настройки"`) beside the theme toggle. Use the XP rules popover style (`topbar__in--pop`) with one checkbox. Close on outside click or second press. Keep the gear when XP is hidden so students can restore it. Check phone header overflow in the walkthrough.

### When `hideXp: true`

Remove XP numbers and mentions. Use neutral wording only where needed.

| Location | Changes |
| --- | --- |
| Header, `src/App.jsx` | Remove “N XP ?” and its rules panel. Ask to reset all course progress without mentioning XP. |
| Problem, `src/components/Task.jsx` | Remove value badge, floating −4, + N XP and breakdown (20 − 5 for hint…). Keep the hint link without −N XP. Ask only whether to reveal answer and solution. Keep error feedback without deductions and answer-viewed status without 0 XP. |
| Lesson, `src/components/Lesson.jsx` | Replace collapsed +N XP with solved. Replace cover earnings, maximum and prices with k of n solved, n problems and ✓. Use solved icons without +N or XP in contents and problem sheet. |
| Catalog, `src/components/Catalog.jsx` | Remove XP tile and XP suffix after k of n solved. |
| Lesson list, `src/components/LessonList.jsx` | Remove XP tile. |

This inventory covers `main` on 2026-12-07. Before editing, run `grep -rn "XP\|xp" src` and apply the same rule to other student XP displays, including cooldown text. Leave `src/admin/`, `src/ege/` and trainers alone. Preserve confetti, correct/uncredited status, explanations, hints and cooldowns.

### Checks

- In `tests/` cover reading, writing, defaults, corrupt values, reset persistence and identical awards with `hideXp: true`.
- In `e2e/walk.cjs` enable hiding. Check lesson and problem for no XP text and wrong answers for no −N XP. Reload and verify hiding persists. Disable and verify restoration. Cover phone and desktop in both themes.
- Update `docs/guides/student.md` and the API section in `docs/guides/developer.md` if present.

## Stage 2 requires the server

Do not implement yet. Store `hideXp` in profiles. Send `getSettings` and `saveSettings` to the server. Flag hidden XP in teacher student lists and logs. Filter rankings by everyone or visible XP only. Whether students see hidden-XP peers in their own rankings remains open.
