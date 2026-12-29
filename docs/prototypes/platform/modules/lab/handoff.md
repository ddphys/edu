# Lab integration · ready for HQ rebuild

Use lab/app.js SHA-256 prefix 8AE743130C24. The open findings in lab/QA.md refer to the earlier 7CAFF2B319FA version. No shared files, peer files, API, event keys, XP or historical records changed.

## Current QA findings

- Reproduced #20 with x = 0.15 m, k = 20 N/m. The previous calculation yielded 0.22499999999999998 J and displayed 0.22 J. Discrete predictions now square integer centimetres and divide by 20000 after multiplying by k. The continuous curve still uses metres.
- Screen and saved explanation both show «20 · 0,15² / 2 = 0,225 ≈ 0,23 Дж». The ±0.005 tolerance stays centred on the unrounded result. The UI shows the inclusive 0.22–0.23 J interval after submission. Tests accepted 0.22, 0.225 and 0.23 and rejected 0.2199 and 0.2301. All 250 spring pairs matched an independent integer-millijoule reference, including 65 midpoints. Existing stored explanations are unchanged.
- Also reproduced competing quiz answers. The first committed outcome still wins. If that outcome differs from the local choice, the review now says «Уже учтён ответ из другой вкладки». The regression covers both directions and matching answers.

## Evidence

The three new tests failed on the earlier script and passed after the fix. From modules, node --check passed for lab/app.js, lab/tests.cjs and lab/qa.cjs. Running node --test lab/tests.cjs lab/qa.cjs passed 20/20 groups (11 module + 9 peer). The independent grid test covered 18,594 predictions, 685 adjacent second-slider transitions, both curves and marker coordinates without a rounding discrepancy. Coverage includes 43 trainers, 25 skill routes, all 1,024 calculator selections, quiz remount, previews and disposal.

The fixed-clock regression still preserves both attempts in #3. Practice uses api.uid() and reuses the ID after a rejected write. Legacy numeric IDs still count. Next follows the filtered list and stops at #8 in «Движение».

## Integration

Open via api.go('lab', { skill }) or { scenario } for 1–43. Skill numbers follow skills/handoff.md. Only students write results to their own ID. Teachers select a visible student and preview without writing. Progress comes from visible lab results only.

HQ browser checks remain. Rebuild the local file, then verify #20, concurrent quiz answers, real IndexedDB across tabs, keyboard focus and layout at 390 and 1440 in both themes. Check #3 at 3 s with 2 and 4 m/s² and #32 with parallel paths. No browser or network used here.
