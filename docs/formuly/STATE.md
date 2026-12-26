# Formulas in ddphys

The Formulas header link opens `./formuly/`. Each demo card has interactive symbols and one worked example. M01 (uniform motion) and T04 (internal energy of a monatomic gas) use original problems. M18 (Newton's second law) uses [FIPI 19F564](https://ege.fipi.ru/bank/index.php?proj=BA1F39653304A5B041B656915DC36B38&qid=19F564).

## Next steps

1. The teacher reviews M01, M18 and T04 and approves the card and expandable example layout.
2. Expand with the [prepared materials](https://github.com/ddphys/edu/tree/0db9fa5a050e9be8bbaee407a1d20db23be8780e/docs/formuly/materials). Start with 25 mechanics cards M01–M33 and 15 quantum physics cards with 15 revised examples. Check the empty formula block in text-only Q05, nuclear indices in Q01 and Q02, solution tables and M25 line wrapping on phones.
3. Mark up M34–M66, then T and E. Check symbols and applicability against the [reference PDF](./formuly-fizika-ege.pdf) and [exam syllabus decisions](https://github.com/ddphys/edu/blob/0db9fa5a050e9be8bbaee407a1d20db23be8780e/docs/formuly/materials/codifier-decisions.md). Preserve IDs across merges. Add search as the catalog grows.
4. Choose one simple example per card, even for equivalent expressions. Write an original if no FIPI problem fits. Include givens, unknowns, substitution and answer. Give numerical equivalents for answers with π and both code and interpretation for changes in quantities. The [204-item draft](https://github.com/ddphys/edu/blob/22d12619127fca101bdd0520d8db080acf0b578e/docs/formuly/materials/examples-v2.json) predates card consolidation.

## Open decisions

| Question | Until decided |
| --- | --- |
| Merge T14 with M66 and M04 with M64? Which expressions belong in T30, E04 and N7? | Keep cards separate and retain original expressions. |
| Where do M41, T21, E06, E44 and E45 belong? | Keep in their sections marked “beyond the syllabus”. M12, M14 and M15 already belong in “Outside the syllabus”. |
| How to present text-based E11 and E17? | Add formulas only where natural. Separate editorial explanations. |
| Approve titles for Q11, M09, M12, M29 and M31 and editor-added conditions? Which Q problems and answers? | Decide at card review. Q examples are provisional. Assess the extra step in E01.1, E40.1 and M36.1 separately. |
| Keep section colors on example labels and borders? | Keep the demo design until review. |

For Q, choose one or two examples for Q04 and Q11, numerical or qualitative for Q08 and Q14, FIPI or original for Q13, a decay variant for Q05 and unknowns for Q03. Later sections need conventions for entering two numbers on the answer sheet and giving constants in original problems. These decisions can wait for section review.

The next phase covers only the reference. Constants, private teacher notes and revision mode come later.

## Build and check

Run `npm ci` and `npm run build` from the platform root. The reference builds into `public/formuly/`. To test cards, serve the build and run `npm run test:demo` from `formuly` with `BASE` set to the section URL without a trailing slash. `CHROME_BIN` points to Chromium. See `formuly/LICENSE` for the original MIT notice.

Full-build checks at 1366×850 and 390×844 covered navigation from the catalog, selecting all three cards, opening a symbol and solution, and returning to courses. “← ddphys” sits above the title on desktop and in the phone top bar outside the sections menu. Root `npm run e2e` checks entry and return via M18. The reference test passed 41/41. The editor opens `new.md`. HTML, LaTeX, Beamer and Typst exports were verified.
