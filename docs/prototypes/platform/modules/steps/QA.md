# Steps QA · pages 9 and 19

## Node results

Node v24.24.0, `app.js` SHA-256 prefix `9DDE99B0E406`. All three syntax checks passed. The implementation suite passed 3,159 algebra and 13 keypad cases. The independent suite passed 15 of 15 tests. Run from `modules`.

```powershell
node --check steps/app.js
node --check steps/tests.js
node --check steps/qa.cjs
node steps/tests.js
node steps/qa.cjs
```

`qa.cjs` runs the classic script in memory with string code generation disabled. It exposes the checker in the test copy and drives registered handlers with simulated fields, storage, watchers and deduplicated results. No browser, network, packages or real records.

## Reproduced and resolved

**Stored work above the editor limits.** On `DA01F29576B8`, loading either `'t=6' + ' '.repeat(117) + '+1'` (122 characters) or fifteen `2t=12` rows followed by `t=6` and `t=-6` (17 rows) discarded the invalid suffix. The teacher saw success for a checked record and a pupil could earn a point by checking the clipped draft.

Tests 14–15 now verify that both records stay intact, the pupil receives a warning and no event is posted until explicit correction and recheck. With 18 stored rows the keypad can move the caret before field selection and deleting row 17 reveals the next one. Keep full-record validation in both `load()` and `progress()`.

**Conflicting drafts.** On the earlier 35,193-byte script, a focused `t=6` draft could post a point on Ctrl+Enter after another tab stored `t=5`. Test 12 now confirms both the button and Ctrl+Enter leave the remote book and results untouched. Keeping the local draft requires a fresh check for credit.

## Verified behavior

- **Algebra.** All 1,128 generated transitions agreed with independently specified roots. Tests expand `a(dx−p)(bx−c)+R(x)=R(x)` in both directions. They cover all four tasks, zero multipliers, repeated roots, missing target roots and distinct nonnegative roots. An extra root of −10⁻²⁰ lies outside x ≥ 0 and leaves the step valid. Adding +10⁻²⁰ makes it invalid.
- **First error.** For `2t=12 → t=-6 → t=6`, the pupil and teacher see transition 2 → 3. The invalid field receives focus and a linked sign hint. Row 4 stays unverified. `6t=12` prompts a question about the sign of `2t`. Blank, malformed, unsupported and unfinished rows produce no practice events.
- **Editing.** Enter copies the last row even from an earlier input. Selected text survives fraction, square, power and root insertion. Entering `I=(1)/(2)` via the keypad yields `I = 1/2 А`. The first two tasks start guided and the last two offer a collapsed hint.
- **Roles and recovery.** A teacher can change pupil and review saved work. A parent sees only the linked child and an assistant reads no books. Learner markup is escaped. Failed writes block task changes. After a posting error, a mistake and a completion survive edits and remount in order. Stable completion IDs prevent duplicate credit in the mock. Disposers remove the listeners and watcher.

## Pending HQ checks

Open the integrated offline page at 1440 and 390 px in both themes. Check line wrapping, keypad reach, selection, Tab order, focus visibility and a single spoken error announcement. Repeat the conflict with two real tabs and verify IndexedDB reload, interrupted posting, role changes and a single skill 1 point in the shared history. No browser or database acceptance is claimed.

## Вопросы владельцу

1. Засчитывать ли ответ `t=12/2` без отдельной строки `t=6`? Сейчас модуль засчитывает его и сам показывает единицу измерения. Для тренировки преобразований предлагаю оставить это правило.
2. Нужно ли в истории повторения показывать подсказку именно к допущенной ошибке? Сейчас в тетради ученик видит вопрос о знаке, а в историю передаётся первая подсказка задачи. Для повторения предлагаю сохранять тип ошибки без текста ученика.
