# Space · ready for HQ integration

`DD.register('space', {mount})` uses the existing API. Optional entry parameters are `{studentId,shape}`. The teacher can select visible pupils and inspect either saved solid. A linked parent can inspect the child on direct mount if exposed by the shell. No assistant reads. Pressure outcomes use skill 10 and stable attempt IDs. Geometry checks remain in the pupil record.

## Verification from modules

Node v24.24.0 passed syntax checks for `space/app.js`, `space/tests.cjs` and `space/qa.cjs`. All six groups in `node space/tests.cjs` passed. Both `node space/qa.cjs` and `node space/qa.cjs --strict` passed 11/11. Peer files, API, tasks, XP and shared build were untouched.

- Fixed the precision finding in QA.md. The prism probe changed from accepting only 15.55 to accepting both 15.55 and 15.65 kPa. Decimal comparison keeps ±0.05 inclusive without widening it. Tests reject 15.54, 15.66 and values just outside the limits, cover both decimal separators and check the unrounded cube reference. The prompt now explains both limits in Russian.
- The simulated `api.watch` test interleaves two pupils, switches during a queued save and checks the selected pupil’s contour, draft, submission and selected solid. Each correct endpoint yielded one skill 10 practice point for its own pupil.

- Resolved the finding in QA.md. An unsent value such as «15,» is labelled «Черновик ученика» with «Ответ ещё не отправлен». Only submitted values get «Ответ ученика».
- `node space/tests.cjs` passed geometry, interaction, recovery and simultaneous submission tests. Two tabs submitting the same correct answer with duplicate Enter generated one event and one practice point. A stale submit could not replace a newer draft or generate a point. A failed result write reused its ID on retry after remount.
- Geometry checks covered 744 permutations and 592 off-plane substitutions. UX and RD notes informed the K → L diagnostic, prefix repair, live announcements, pressure focus and midpoint-only scope.

## Integrated checks for HQ

- Rebuild after the precision fix and run `node space/qa.cjs --strict --bundle` against the updated page.
- Cube BC → CD → DD₁ → D₁A₁ → A₁B₁ → BB₁ gives 6.0 kPa. Prism AB → CA → C₁A₁ → A₁B₁ gives 15.6 kPa. Either direction and any cyclic start work.
- Check file:// reload with real IndexedDB, a live teacher tab, pupil switching, result deduplication and Study skill 10. Confirm the parent menu policy in the shell if parent entry is desired.
- At 390 and 1440 px in both themes, check initial labels, overlapping targets after rotation, keyboard-only completion, focus after repair and Shift-drag. The local tests use doubles. No browser slot used.
