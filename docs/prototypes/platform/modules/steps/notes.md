# Algebra notebook

The reference slides describe line-by-line reasoning (9) and a keypad for practice (19). All four physics problems are original. Skills follow the local practice catalogue. No exam equivalence or XP.

| Task | Skill | Equation | Answer on the stated domain |
| --- | --- | --- | --- |
| walk | 1 | 4t = 12 + 2t | 6 s |
| force | 3 | (F − 5)/4 = 3 | 17 N |
| current | 18 | 4I + 8I = 6 | 1/2 A |
| speed | 7 | 2v²/2 = 25 | 5 m/s |

## Verification

Each given has one nonnegative real solution r. The first three reduce to linear equations and the last reduces to v² = 25. For each student line, expand the difference between sides to a polynomial P with exact rational coefficients. A constant gives either all or no solutions. For a nonconstant polynomial, require P(r) = 0. In degree two the only other possible root is −b/a − r. It must be negative or identical to r. This proves equality with the preceding accepted solution set and permits reordered sides, shortcuts, repeated roots and negative extra roots. Stop at the first invalid transition. A final answer isolates the variable on one side with no variable on the other.

The domain x ≥ 0 justifies √(x²) = x. The parser supports decimal commas and points, implicit multiplication before the variable, brackets or a root, and explicit multiplication or division from left to right. Numeric powers allow integer exponents from −8 to 8. Intermediate polynomials have degree at most two. Denominators must simplify to nonzero constants. Radicals require an exact rational square or a rational square times x². A line has at most 120 characters. The notebook permits 16 student lines. Rational arithmetic rejects intermediates over the 200-character numerator-plus-denominator budget. Undefined, unsupported, blank and malformed expressions receive no practice outcome. Parsing never runs student input as code.

## Persistence

The immutable first row comes from the task. Student edits use api.update on the pupil ID, preserve sibling fields and serialize writes per mount. A revision mismatch retains the local draft, blocks checks and offers explicit reload or overwrite. Overwrite copies the draft and mode over the freshly loaded record. It requires another explicit check before a new award.

A committed check queues an outcome before api.result. Positive attempt numbers denote mistakes. Zero denotes completion, with one stable completion ID per pupil and task. Remove a queued outcome only after delivery. Duplicate delivery after an interrupted acknowledgement uses the same ID. Rechecking unchanged lines creates no new attempt. No student line text enters shared events. Teacher and linked parent review saved rows. The assistant has no access.

Run the commands in handoff.md from modules. The unit script exposes private helpers only in a test copy. Peer QA uses a simulated DOM and storage. Actual rendering, persistence across browser reloads and cross-tab notifications remain shell integration checks.
