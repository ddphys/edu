# Formula answer builder pilot specification

Based on the [plan](formula-input.md) and [research report](formula-input-research.md). This brief records Opus's decisions and the first implementation task.

## Pilot decisions

| Question | Decision |
| --- | --- |
| Input | Pin MathLive to `0.111.4`. Load with `import()` only when opening a `formula` problem. Keep it out of the main bundle. |
| Parsing and grading | Write a small parser for the field's LaTeX subset and a custom evaluator. Exclude Compute Engine. It costs at least 144 KiB gzipped, releases weekly with changing Node requirements and still needs custom tg, ctg, comma and implicit multiplication support. A dependency-free module can move to the server unchanged. |
| Answer mode | Exact over the full problem domain. Give no credit or penalty for 1,73 in place of √3. Ask for exact numbers and give √3 as the example. |
| Empty denominator | Treat as 1 when the numerator is filled. |
| Review required | No such state in the pilot. If too few points support reference evaluation, ask the student to simplify and retry without XP loss. |
| XP and attempts | Use shared `Task.jsx` and `engine.js` unchanged. |
| First use | One problem 26 demo in `demo`. |
| Symbols | Mechanics set below plus a separate full alphabet tab. |
| Extra variables and dimensions | Mark wrong without specific hints. Revisit after student trials. |
| Common mistakes | Include the mechanism. Teacher approves demo feedback when merging the PR. |

## Problem data

Preserve the draft student-facing notes in this example.

```json
{
  "type": "formula",
  "lhs": "v_0",
  "palette": "mechanics",
  "answer": "\\frac{2g\\tau}{\\sqrt{3}\\sin\\alpha}",
  "vars": {
    "g": { "min": 9.7, "max": 9.9 },
    "\\tau": { "min": 0.1, "max": 10 },
    "\\alpha": { "min": 0, "max": "\\pi/2", "angle": true }
  },
  "mistakes": [
    { "answer": "\\frac{g\\tau}{\\sqrt{3}\\sin\\alpha}", "note": "Черновик: проверьте, как найдено время до столкновения." },
    { "answer": "\\frac{2g\\tau}{\\sqrt{3}\\cos\\alpha}", "note": "Черновик: вертикальная составляющая начальной скорости — v₀ sin α." }
  ]
}
```

- Public (`split` → `pub`) fields are `lhs` and `palette`. Keep `answer`, `vars` and `mistakes` private. The variable list would suggest the answer.
- Bounds `min` and `max` are exclusive. Accept numbers and expressions such as `\pi/2`.
- Normalize names like `g`, `\tau`, `v_0` and `m_1`. Subscripts belong to names. Distinguish `m` and `M`.

## Parser

Return an expression tree or actionable error from field LaTeX.

- Accept digits, decimal commas (`2,5`, `2{,}5`) and decimal points.
- Accept Latin and Greek letters (`\alpha`, `\tau`, …) with subscripts such as `_0`, `_{1}` and `_{\text{max}}`.
- Support `+`, `-`, `\cdot`, `\times`, implicit multiplication, `\frac{}{}`, `^{}`, `\sqrt{}`, `\sqrt[n]{}`, `()`, `\left(…\right)` and the constant `\pi`.
- Support `\sin`, `\cos`, tangent (`\tan`, `\operatorname{tg}`, `\mathrm{tg}`) and cotangent (`\cot`, `\operatorname{ctg}`, `\mathrm{ctg}`). Interpret `\sin^2\alpha` as (sin α)².
- An unparenthesized argument can contain one number and/or one letter, e.g. `\sin\alpha` or `\sin 2\alpha`. Reject two consecutive letters (`\sin\alpha\tau`). Ask the student to distinguish sin(ατ) from sin α · τ using parentheses.
- Explain how to fix empty cells (`\placeholder{}` or empty `{}`), unmatched parentheses and unknown commands. Parse errors cost no XP.

## Grading

Keep parsing, evaluation and comparison in React-free `src/types/formula/check.js`. Call it from `check()` in `index.js`.

1. Parse the reference and submission.
2. Generate 30 value sets with a reproducible random seed from the problem ID. For `angle: true` include π/6, π/4 and π/3 where in domain, plus points near both ends. Assign random values from 0.5 to 5 to submitted letters absent from `vars`.
3. Return undefined for absolute divisors below 1e-12, even-root radicands below −1e-12, tg or ctg poles (absolute cosine or sine respectively below 1e-12) and nonnumeric results. Thus R·cos 2α / cos 2α is undefined at α = π/4.
4. Count only points where the reference is defined. Below 20, report inability to check without penalty.
5. If the submission is undefined at any counted point, mark wrong and explain it is undefined for some allowed values.
6. Accept if |a − b| ≤ 1e-9 · max(|a|, |b|) + 1e-12 at every counted point.
7. Otherwise compare against each `mistakes` expression the same way. Mark a match wrong and show its note.
8. Otherwise, if the submission contains a decimal and differs by at most 2% everywhere, ask for exact numbers without XP loss.
9. Otherwise mark wrong.

Use the common `check()` outputs `{ invalid }`, `{ correct: true, patch }` and `{ correct: false, patch, note }`. On completion `reveal` returns the reference for KaTeX display.

## Input and panel

Render a fixed `lhs =` on the left with KaTeX. Start MathLive on the right with `\frac{\placeholder{}}{\placeholder{}}` and the cursor in the numerator. Use decimal commas, disable field menus and sounds, bundle fonts without external CDNs and support shortcuts for `tg`, `ctg`, `tau`, `alpha` and other Greek names.

Provide four custom MathLive tabs.

- Letters (`mechanics`) — g, m, M, h, H, l, L, R, r, t, T, v, v₀, u, a, F, N, k, x, y, s, S, p, α, β, φ, μ, τ, ω, ρ, m₁, m₂.
- Functions — fraction, √, ⁿ√, x², xⁿ, subscript, ( ), sin, cos, tg, ctg, π.
- 123 — digits, comma, +, −, ·.
- abc — full Latin and Greek alphabets.

Repeat ←, →, ⌫, undo, clear and check (submit the problem form) along the bottom of every tab.

- On phones suppress the system keyboard. Tap the field to open the panel. Keep the field visible above it in both orientations. Buttons must be at least 44 × 44 CSS pixels.
- On desktop support physical typing. Open the panel on first focus and via an adjacent symbol panel button.
- Screen readers announce “Answer, v₀ equals”. Print `v₀ = ______`.

## Course editor

Use simple text fields for `lhs`, `answer`, `vars` and `mistakes` with KaTeX preview below. `validate()` requires a parsable reference, all its variables in `vars` and defined values at 20 or more of 30 points.

## Checks

Vitest coverage for `check.js` must include these cases.

- Accept the reference, 2√3gτ/(3 sin α), reference · sin(α + 2π) / sin α and (2/√3)·gτ/sin α. Test `\tan` and `\operatorname{tg}` in a separate formula.
- Reject reference · cos 2α / cos 2α, half the reference (matching `mistakes` note), cos replacing sin (matching note), 2gτ/(√3 · 0,5) and an extra m.
- Treat 2gτ/(1,73 sin α) as almost correct. Reject empty cells, `\sin\alpha\tau` and unclosed parentheses as parse errors. Parse `2{,}5` as 2,5.

Pass `npm test`, `npm run build` and `npm run e2e`. Add the demo to the walkthrough. Enter a correct answer with panel buttons on a Playwright iPhone and via keyboard on desktop. Report gzipped main size before and after and the separate MathLive chunk size.

## ChatGPT prompt

Use Astra with high effort for the parser, evaluator, third-party integration and edge cases.

```text
Implement the formula answer builder pilot in ddphys/edu on GitHub (physics education site, https://ddphys.vercel.app/). You need write access and command execution. Reply in Russian.

The owner teaches physics. Reviewer Claude Opus is unavailable directly. Record disputed or unclear points under “Questions for Opus” at the end of your report. Do not resolve them unilaterally.

Add the formula problem type and one problem 26 example to the demo course.

Read first
1. AGENTS.md and STATE.md. Repository rules are mandatory.
2. docs/formula-input-tz.md. Follow this specification strictly.
3. docs/formula-input.md and docs/formula-input-research.md for context.
4. src/types/index.js, src/types/number/ as the model and src/components/Task.jsx.

Sequence
- Branch work/formula-input from current main.
- Start with check.js and Vitest tests, then View.jsx and panel, then Editor.jsx, demo and walkthrough.
- Run npm ci, npm test, npm run build and npm run e2e per AGENTS.md.
- Update the formula answer builder row and Open Git work in STATE.md.
- Open a PR into main. It changes the site. Only the owner may merge.

Leave shared XP, attempt and hint logic and other answer keys unchanged. Do not add Compute Engine or other engines. Never load MathLive from a CDN.

Report
1. PR link and work by specification item.
2. Check commands and results.
3. Build sizes before and after.
4. Gaps and deviations with reasons.
5. Questions for Opus.
```
