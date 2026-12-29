# Steps R&D · slides 9, 19

Keep the offline parser in `app.js`. Validate each task’s sole solution r on x ≥ 0. Parse up to 16 student rows of 120 characters without `eval`. Use exact BigInt fractions, nonzero constant denominators, rational square roots and polynomials of degree ≤ 2.

For each row, form P = left − right. Reject constants and P(r) ≠ 0. For quadratics, reject a distinct second root −b/a − r ≥ 0. Every accepted row thus preserves the previous solution set. Alternatively, checking named reversible operations simplifies hints but can reject valid shortcuts.

## Local experiment

`node steps/tests.js` passed 246 cases. All 2,904 verdicts across four tasks agreed with independently derived root sets. Test both factored and expanded `a(2x−i)(2x−j)=0` for a ∈ {−3,0,2} and i,j ∈ {−12,−2,−1,0,1,2,3,10,12,13,34}.

Add `9*((10^8)^8)^3*10^6*t=0` as a `walk` regression case. It now returns `unsupported` after parsing. For oversized coefficients, suggest simplifying numbers. Score neither unsupported input nor syntax errors.

## Integration

Enter copies the last row. Preserve selections for fractions, powers and roots on the numeric keypad. `2t=12 → t=-6 → t=6` stopped at transition 2 → 3 with «Проверь знак. Может ли t быть меньше нуля?» Show hints automatically on tasks 1–2, on request thereafter. Keep saved rows and diagnostics read-only for teachers.

## Estimated effort

Budget 16–28 hours for one engineer to finish four tasks and regression tests on the existing shell, then 2–4 hours/month for maintenance. Year one totals 40–76 hours without new content.
