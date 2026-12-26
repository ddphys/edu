# Formula answer builder plan

Students enter a general formula in EGE problem 26 and other Part 2 problems, later in trainers. Grade mathematical equivalence across different forms. Students could guess among four options, so let them build the answer on desktop or phone.

In problem 26 of the 2027 EGE demo, one modeling clay ball is thrown at angle α and a second falls from rest. They stick together, moving horizontally immediately after impact, and reach the ground after time τ. Find v₀.

The answer is v₀ = 2gτ / (√3 · sin α). Accept any equivalent form, including 2√3·gτ / (3 sin α), (2/√3)·gτ/sin α and 2τg/(sin α·√3).

## Student experience

Draft for refinement after research. See the [pilot specification](formula-input-tz.md) for implementation decisions.

### Answer field

- Fix “v₀ =” on the left. It identifies the requested quantity without giving a hint.
- Start with an empty two-cell fraction on the right and the cursor in the numerator. An empty denominator means 1, so students can enter v = √(2gh) without deleting the fraction.
- Show stacked fractions, radical bars and superscripts as in a notebook. Hide linear input such as `2*g*t/(sqrt(3)*sin(a))`.
- Allow implicit multiplication (2gτ). Highlight missing entries or unmatched parentheses without spending an attempt.
- Support Russian notation (tg, ctg and decimal comma).

### Phone

Tapping the field must suppress the system keyboard. Slide a calculator-style panel up from the bottom with the field visible above it.

- **Letters** includes topic quantities such as g, τ, α, β, m, M, h, H, l, R, t, v, v₀, a, μ, F and k. Use the same set across the topic so the palette cannot reveal the answer. Offer full Latin and Greek alphabets separately.
- **Functions** always includes fractions, √, x², xⁿ, subscripts, parentheses, sin, cos, tg, ctg and π.
- **123** offers digits, comma, +, − and ·.

Keep ← and → for cursor movement, ⌫, Clear, ↶ (undo) and Check visible. Use buttons at least 44 × 44 px and STIX for formulas as on the site. Support landscape too.

### Desktop

Type letters and numbers directly. `/` creates a fraction with the preceding factor in the numerator. Use `^` for powers, `_` for subscripts and `sqrt` for roots. Recognize `sin`, `cos` and `tg` as typed and replace Greek letter names such as `tau` and `alpha` automatically. Tab and arrows move between cells. Ctrl+Z undoes changes. Offer the same panel beside the field for mouse use.

## Grading

1. Parse the formula into an expression tree.
2. **Initial numerical proposal.** Evaluate both expressions at several random points in the allowed domains (g ≈ 9.8, τ > 0, 0° < α < 90°). Accept matches within tolerance at every point, including trig identities. The draft skips undefined points. See [research findings](#research-findings) for the risk and the pilot specification for the revised rule.
3. Keep common wrong formulas and explanations in the answer key. Give targeted feedback for matches, e.g. a missing factor of two means checking time to collision, or sin was used instead of cos. Only change the key and list with teacher consent.
4. Decide on dimensional checks after research. A hint that the result lacks the dimensions of speed would help without giving the answer.
5. Choose variable ranges of order unity. The evaluator treats divisors below 1e-12 in absolute value as zero. Represent constants such as G and e as symbols with their own domains.
6. Keep checking independent of React in `src/types/formula/index.js` to allow unchanged server migration. Until then, the browser can read `answers.json` as for numeric problems.

## Integration

- Add `formula` under `src/types/formula/` (`index.js`, `View.jsx`, `Editor.jsx`) following `src/types/index.js`.
- In the course editor, let teachers use the same builder for the reference answer and specify the unknown, variables, domains, palette and common mistakes.
- Print an empty “v₀ = ______” box.
- Later extend to [friction trainer](trainer-friction.md) level 7 and course Part 2 problems.

## Stages

| Stage | Scope | Responsible | Status |
| --- | --- | --- | --- |
| 1 | Existing products, libraries, equivalence and mobile input. [Prompt](#research-prompt), [findings](#research-findings) | ChatGPT, owner supplies report | Complete |
| 2 | Choose a library or custom field, agree decisions with owner, write [pilot specification](formula-input-tz.md) and implementation prompt | Opus | Complete |
| 3 | First `formula` implementation, panel, grading, demo problem 26, Vitest and phone and desktop walkthroughs | ChatGPT (Astra) | Complete |
| 4 | Review, fixes and refinement | Opus | Complete |
| 5 | Teacher trial on phone and desktop, then editor, common mistakes, courses and trainer | Owner and Opus | Deferred |

## Stopping point

The owner deferred this work on 2026-12-07 as a lower priority. The pilot passed checks but remains outside `main`.

- [PR #30](https://github.com/ddphys/edu/pull/30), `work/formula-input` — ChatGPT implementation of the [specification](formula-input-tz.md).
- [Draft PR #32](https://github.com/ddphys/edu/pull/32), `claude/nifty-cerf-mxhxrn` — PR #30 plus fixes from Opus review. Resume here. Merging it will also mark #30 merged on GitHub.

On 2026-12-07 PR #32 passed 308 unit tests, the build and 383 walkthrough checks (emulated iPhone 13 and desktop). Main JS grew from 173.9 to 177.3 KiB gzip. The separate 223 KiB MathLive chunk loads only for formula problems.

When work resumes,

1. Merge current `main` into `claude/nifty-cerf-mxhxrn`. Keep the `main` versions of `STATE.md` and this plan, then update the workstream row.
2. Run `npm ci`, `npm test`, `npm run build` and `npm run e2e`.
3. The owner should open the Vercel preview on physical iPhone and Android devices. Check for unwanted system keyboard activation, field visibility above the panel and ease of tapping buttons.
4. Obtain approval for the following proposed student feedback for demo problem 26. Changing the key requires teacher consent. Original wording for review follows.
   - gτ/sin α — «Горизонтальна общая скорость шариков после удара. Первый шарик перед ударом не обязательно в верхней точке: запишите закон сохранения импульса по вертикали для обоих шариков.»
   - 2gτ/(√3 cos α) — «Вертикальная составляющая начальной скорости равна v₀ sin α.»
   - 2gτ/(3 sin α) — «Проверьте, как из высоты столкновения найдено время до удара: τ² = 3t².»
5. Mark PR #32 ready for review. Only the owner may merge it because it changes the site.
6. Continue stage 5 with a convenient reference answer editor, palettes for other topics and integration with courses and the trainer.

### Known limitations

- The browser can access answer keys until a server exists.
- Typing `mu`, `tau` and similar names produces μ, τ and other Greek letters. Other MathLive defaults (`gt` → >, `sh` → sinh, `kg` → units) are disabled.
- Handwriting input was considered and deferred. Ready-made recognition services cost money and free models need a server.

## Research findings

Summary of the [ChatGPT report](formula-input-research.md) dated 2026-12-07.

- Use a [MathLive field](https://mathlive.io/mathlive/guides/react/) and separate checker. MathLive supports stacked fractions, roots and a customizable virtual keyboard. It added 217 KiB gzip in a React 19 + Vite trial. Load it only on pages with formula problems.
- Research recommended Compute Engine 0.173.0 for parsing and comparison. On Node 22 it accepted both forms for problem 26, including 2√3gτ/(3 sin α).
- Check domains before cancellation. Multiplying the correct answer by cos 2α / cos 2α can pass random tests yet be undefined at the allowed α = 45°. Skipping this point hides the error.
- Configure Russian notation explicitly. The default parser reads `1,73` as `173`. Setting the decimal separator restores 1.73. Map `tg` and `ctg` explicitly.
- The virtual keyboard remains untested on physical iPhones and Android phones.

## Open questions

| Question | Until decided |
| --- | --- |
| Palette per topic or course? | Use one per topic with extra letters. |
| Accept approximations such as 1,73 for √3? | Decline and request exact notation. |
| Say that the answer should be independent of m? | Withhold this hint pending a teacher decision. |
| How many attempts and what penalty? | Follow numeric problems. |
| Start in courses, the EGE page or a trainer? | Start with a course demo problem. |

## Research prompt

Run **Astra with high effort** and web search, preferably deep research. Use a new chat without repository access. Compare and assess the products and libraries.

```text
Gather evidence for a design decision. Write no code and make no repository changes. Reply in English.

CONTEXT
The owner teaches physics and is building https://ddphys.vercel.app/ (ddphys/edu) for physics EGE preparation. The site uses React 19, Vite, KaTeX and STIX Two for formulas. It is static on Vercel. The browser currently sees keys. Grading will move to a server later. Students use desktop, iOS Safari and Android Chrome.

You research and implement. Claude Opus defines tasks and reviews them. You cannot contact Opus directly. Leave disputed or unclear decisions open and list them under “Questions for Opus” at the end.

GOAL
Build a general formula answer field. In problem 26 of the 2027 physics EGE demo, one ball is thrown at angle α, another drops from rest at height, and they stick together in a perfectly inelastic collision. They move horizontally immediately after impact and reach the ground after time τ. Find v₀. The answer is v₀ = 2gτ / (√3 · sin α).

- Students must compose answers. Multiple choice allows guessing.
- Support notebook-style stacked fractions, roots, powers, subscripts (v₀, m₁), Greek letters, sin, cos, Russian tg and ctg and decimal commas.
- Start with a blank numerator and denominator beside fixed “v₀ =”.
- On phones suppress the system keyboard. Keep the field above a bottom panel with letters, functions, digits, cursor arrows, delete and undo.
- On desktop support / for fractions, ^ for powers, sqrt, sin, tau → τ and mouse use of the same panel.
- Use a shared topic palette with extra letters to avoid giving away answers.
- Accept equivalent forms such as 2√3gτ/(3 sin α). Ideally recognize common mistakes and give specific hints.

RESEARCH
A. Check at least STACK (Moodle), WeBWorK, Möbius (Maple TA), Wiris Quizzes and MathType, Khan Academy (expression problems and KAS), Mathspace, Brilliant, Desmos, GeoGebra, Stepik (mathematical formula problems), Sirius.Courses, YaKlass, Foxford, Uchi.ru, Yandex Textbook, Skysmart, Reshu EGE, Photomath and Microsoft Math Solver (keyboards). Add other discoveries. For each, cover formula answer entry, mobile appearance with screenshot or video links, equivalence checks, useful patterns and pitfalls.
B. Compare MathLive and CortexJS Compute Engine, MathQuill, Wiris MathType, math.js, nerdamer, Algebrite, KAS and a custom field. Cover license, gzip size, maintenance (latest release and 2025–2026 activity), React 19 and Vite compatibility, keyboard customization (tabs, buttons, suppressing system keyboard, known iOS Safari and Android Chrome issues), tg, ctg, decimal comma, output (LaTeX, MathJSON, tree) and screen readers.
C. Compare random substitution with symbolic systems (CAS). Cover domains, roots, trig periodicity, floating-point precision, degrees and radians, and approximations such as 1,73 for √3. Explain STACK potential response trees and their use in recognizing errors. Identify dimensional checks in use and available tools.
D. Find research and guidance on mathematical keyboards, target sizes, tabs, fraction navigation, templates, undo and common entry errors. Address empty cells and unclosed parentheses.
E. Assess guessing and fairness, extra letters, attempts and whether and how to hide a static site's key without a server.

REPORT
1. Recommend an existing library or custom field and explain why in at most 10 lines.
2. Product table for A.
3. Library table for B.
4. Equivalence algorithm with pitfalls and mitigations.
5. Phone and desktop recommendations linked to successful examples.
6. Risks and open issues.
7. Questions for Opus.

Give a link and verification date for each fact. Mark unverified claims “unverified”. Report missing evidence honestly. Never invent findings. Keep to 4–6 pages.
```
