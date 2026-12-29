# Ledger QA · pages 31, 33, 36

## Open finding for Family

With two deadlines, `family/app.js` → `payment()` pairs the full balance with the earliest expired date. The parent can mistake a later instalment for arrears. Reproduced through both registered modules in Node with the same `home:s1` and a fictional linked parent.

On 2028-03-10, post 600 RUB due March 9, 300 due March 15 and a payment of 250. Ledger shows 650 outstanding and 350 past due on March 9. Family shows «К оплате 650 ₽» and «Срок оплаты истёк 9 мар. 2028 г.» without 350.

**Recommendation for Family** — show `balance` separately and pair `dueDate` with `nextAmount`, as Desk does. Label this the earliest instalment. It can be less than total arrears across several deadlines. When the amount is absent, direct the parent to the ledger. Keep staff records out of the family view.

## Local verification

Node v24.24.0, from `modules`. Ledger source SHA-256 prefix `B63EB2E37BEA`. Read `CONTRACT.md`, the three local reference pages, handoff, module notes, UX and RD.

```text
node --check ledger/app.js
node --check ledger/tests.js
node --check ledger/qa.cjs
node --test ledger/tests.js ledger/qa.cjs
node ledger/qa.cjs --family
```

Syntax checks passed. The combined ledger run passed 26/26 checks (14 existing, 12 independent). The earlier 11-check HQ log predates the class totals test. The separate `--family` run passed all 12 ledger checks and failed the additional consumer check above.

`qa.cjs` runs the unchanged classic script via `DD.register` and `mount`. Form fields, DOM events, atomic drafts, remote notifications and downloads are simulated. No packages, browser, network or persistent writes.

| Verified in Node | Observed result |
| --- | --- |
| Due order and credit | On March 10, 600 due March 9 plus 300 due today less 250 leaves 650 owed, 350 overdue. Paying that 350 clears arrears. Coverage stops at a gap. An advance of 90 for s1 leaves s4’s 320 debt intact. |
| Reconciliation and edits | A 1 RUB mismatch in either direction left data unchanged. Moving 200 from February to 220 in March reopened both months and retained January. Voiding removed the receipt and preserved the private audit. Zero and 1,000,000,000 RUB receipt totals reconciled. |
| Access and CSV | Parent routed to s4 read only linked s1. Home history contained dated receipts without charge rows, IDs or correction reasons. Student, assistant and non-owner teacher mounts read no books. Owner CSV bytes showed February closing debt of 1,150 and current credit of 50, a dated check, quoted formula-like name and no private reason. |
| Editing and conflicts | Empty month blocked an open check. Cancelling a month change after another pupil’s edit kept export blocked until refresh. Independent staff and home revision conflicts rejected stale saves. Failed save retried once, double submit produced one posting and disposal removed handlers. |
| Local preview | 210 × 3 yielded 630 RUB. January 31 clamped to February 28 or 29 then returned to March 31. December crossed the year boundary. Invalid dates and amounts were rejected. No batch, download or intercepted network call occurred. |

## Pending with HQ

- Check the rebuilt `file://` page with a fresh fictional dataset. Repeat the two-deadline case in Ledger and Family, switch roles, reload and check that private corrections remain hidden.
- Use two real tabs to test overlapping edits, failed transaction rollback and recovery after reopening. Check IndexedDB persistence and actual remote delivery.
- Download as t1 and open the CSV in the target spreadsheet reader. Verify 13 columns, Cyrillic, dates, numbers and literal text. Confirm that other roles have no export.
- Check 1440 and 390 px, both themes, keyboard focus, discard prompts, errors and the preview with network recording. Local role simulation does not protect against the browser owner.

## Что увидит семья

**Сколько нужно было внести к 9 марта?** Из 600 ₽ уже внесли 250 ₽, осталось 350 ₽. Ещё 300 ₽ нужно внести к 15 марта. Общий долг составляет 650 ₽.

**Видна ли родителю причина исправления?** Нет. В выписке остаются актуальные суммы и даты оплат. Историю исправлений видит преподаватель.

**Спишутся ли деньги после ежемесячного расчёта?** Нет. Расчёт показывает три даты и суммы. Он не создаёт начислений и не запускает автоплатёж.

## Вопросы владельцу

- Если у семьи несколько начислений, всегда погашать сначала ближайший срок или дать преподавателю выбрать конкретное занятие? Сейчас действует порядок по сроку, затем по дате занятия.
- Достаточно ли сверять общую сумму оплат за месяц по каждому ученику? Сейчас совпадение итогов не выявит два взаимно компенсирующих расхождения по отдельным платежам.
- Нужна ли отдельная запись о возврате аванса? Сейчас остаток переносится на следующие занятия, а исправление и отмена предназначены для ошибочных записей.
