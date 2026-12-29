# Ledger UX · slides 31, 33, 36

## Owner · t1

At 1050 px, group month, receipts, charges and «Скачать CSV за месяц» above the roster. Label export scope «Все ученики» and date current balances in the CSV. Keep both owner checks. Disable export and reconciliation when the visible month is empty or invalid. `choose()` retains the previous month.

List overdue pupils first. Show overdue amounts and deadlines in text. Selecting a pupil focuses their heading. Stack rows at 390 px. Separate «Баланс на сегодня» from monthly totals. In `render()`, filter teacher history by operation month with «За всё время» available.

## Actions

«Начислить» collects whole rubles, posting date, lesson coverage and deadline. «Записать оплату» records amount and date. «Сверить за месяц» compares this pupil’s receipts with the statement. Show which total is higher and by how much.

Before correction or cancellation show balance before and after, require a reason and flag months needing another check.

In `choose()` and `click()`, confirm discarding edits. Give «Исправить» accessible context from the row’s type, date and amount. Restore focus after save or close. Announce errors and remote changes.

## Family and preview

Parents see only their child’s balance, «Оплачено по», next amount, deadline and payment history. Render summary fields directly from `home:<id>` before limiting published history to receipts.

Owner preview lists three dates and amounts in memory. «Только расчёт. Начислений и списаний не будет». No network.
