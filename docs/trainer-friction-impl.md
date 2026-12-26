# Friction trainer implementation brief

For the implementer in a separate chat. Complete one stage per session. Publish, wait for teacher review on a phone, then start the next stage.

## Read first

1. `docs/trainer-friction.md` for goals, levels, explanation algorithm and decisions.
2. `docs/trainer-friction-tasks.md` for every situation, type, direction and explanation. Never change answers or add situations. Ask the teacher if unsure.
3. `docs/trainer-friction-mockups/maket-B2.png` for both themes. Reuse styles from `docs/trainer-friction-mockups/mockups.html` (`?v=B`). Ignore rejected A, C and original B.
4. `README.md` for site structure and checks.

## Decisions

- Show Trainers in the header for everyone. No XP, course scoring or passed-level markers. Unlock every level immediately.
- Each series has 10 problems. Show completion progress and a top counter (✓ 6 of 8). After problem 10, show results (✓ 8 of 10) and buttons to retry or return to levels.
- Ask static, sliding, none or indeterminate without calculation, then direction via buttons below the diagram. Skip direction for the last two types. Credit only if every required step is right first time.
- On error highlight the right option and draw the friction arrow. Use a light card with a colored top stripe, a reason and buttons for stepwise help or continuing. Avoid dark popups. For correct answers give brief confirmation, Next and optional explanation.
- Repeat a missed situation once later in the series, mirrored where possible.
- Follow B2 game cards with large text, rounded corners and shadows below buttons. Avoid the school virtual lab style. Follow the site `data-theme` toggle.
- Bundle Manrope for UI and STIX Two Text for forces from npm `@fontsource/...`. No Google Fonts requests. Generate SVG in code for both themes without image files.
- Log answers like course attempts via `src/api/attempts.js`.

## Stage 1 · Framework and levels 1–2 complete

All 12 items are complete. A retry replaces an unseen item to keep exactly 10. Keep the site header during practice. A wrong first step opens feedback immediately and skips direction. Use dashed arrows for unknown magnitudes (1.10, 2.9). See `README.md`.

1. Add `#/trainers`, `#/trainers/friction` and `#/trainers/friction/<level>` to `src/routes.js` and test in `tests/routes.test.js`.
2. Fit the header button in `src/App.jsx` even on phones.
3. Load `src/trainers/` separately with `lazy` like the editor and EGE form.
4. List one Friction card.
5. Show seven level cards. Mark unfinished 3–7 coming soon and disable entry.
6. Draw mirrored SVG with hatched table, incline, wall, block, string, `v`, `F` and `a` arrows, target highlight and feedback friction arrow.
7. Randomize level order and mirroring in a 10-item series with retries, counter, bar and results.
8. Cover all level 1 and 2 situations in the key.
9. Give a hint and expandable steps. Fixed supports need no frame switch until stage 2.
10. In Vitest check each situation and mirror against the key. Flip horizontal direction and slope, preserve vertical direction, require exactly 10 and return errors to the queue.
11. In `e2e/walk.cjs` enter via the header and answer incorrectly and correctly. Check overflow on desktop and phone in both themes.
12. Update `README.md` trainer coverage and mark stage 1 complete in the plan.

## Stage 2 · Levels 3–4

Add horizontal and inclined belts, a board with a block and questions identifying which body acts on which. For moving supports animate a classroom/support frame switch in feedback. In the support frame the support stays still and the body moves relative to it.

## Stage 3 · Levels 5–6

Add a truck and box, person, car wheel, cart with wall, top view of disk, corner and rotating cylinder. Follow key directions for buttons.

## Stage 4 · Level 7

Ask several questions per diagram. Include a pulley with string and weight and a board on an incline.

## Stage handoff

1. Require green `npm test`, `npm run build` and `npm run e2e`.
2. Commit to the working branch, open a PR into `main` and merge into `main` for publication. The teacher authorized immediate merging for this brief. Follow current repository merge authority.
3. Tell the teacher what changed, link the site, include phone screenshots in both themes and list failures or uncertainties.
4. Ask about physics or design doubts. Never decide them silently.
