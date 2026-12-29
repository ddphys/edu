# Office QA · slides 2–4, 25–26, 33

## Rerun for implementation and HQ

22/22 independent checks passed. No skips or TODOs. 10/10 developer checks passed separately. O1–O3 no longer reproduce. One visible consistency issue remains during a delayed refresh.

**O4 · Late request.** Open consultations as s2 while c1 is free. Confirm s1 in the teacher tab. Before delivering the update to s2, click «Подать заявку». The module persists c1 in `s2.requests` and reports «Заявка отправлена. Ждём подтверждения преподавателя.» After refresh s2 sees «Занято». Only s1 holds the booking. The test asserts winner integrity and refreshed status and prints a diagnostic for the late write.

The request handler checks cached public availability and updates only the pupil record. The confirmation batch checks fresh availability. Keep that batch. To reject late requests, HQ can provide a transaction that checks the public slot before writing the authenticated pupil's request. Keep public writes teacher-only. Until then explain that availability can change before confirmation.

## Reproduction

From `modules` with Node.js v24.24.0, no packages or network. Rerun 2026-12-29 at 15:39:57 UTC+03. SHA-256 prefixes identify `office/app.js` `32B3C3E3BA6F`, `database.js` `F5FCE45319D6` and `office/qa.cjs` `5A658E04E958`.

```powershell
node --check office/app.js
node --check office/qa.cjs
node --test office/qa.cjs
node --test office/tests.cjs
```

`qa.cjs` runs the unmodified registered module and actual databaseLayer in Node VM contexts. It reads rendered control attributes, dispatches events, captures routes and CSV data URLs, and models storage transactions in memory. Caches are per tab. Refresh is explicit. The clock starts at local 2028-02-23 10:00. No profile or live data is used.

The new consent check explained the missing student controls in the old fixture. Permitted fixtures now use fictional linked parents through the family API. First-run tests retain shell defaults. Unapproved s4 sees no lessons. After p1 withdraws consent a stale s1 request fails inside the transaction, with no pupil write.

## Verified regressions

| Case | Previous result | Latest observed result |
| --- | --- | --- |
| O1 · Archive s1, issue from stale teacher roster | Archived s1 could redeem a new invitation | Issuance rejected. No code or redemption |
| O2 · Cancel l1, then mark s1 absent from stale tab | Both attendance copies changed | Both retain `present`. Teacher sees conflict |
| O3 · Export 497 added and four platform pupils | Single 501-row file rejected by importer | Two UTF-8 files of 500 and 1 rows, 15,400 and 49 bytes. All 501 rows unique. Both previews accepted. All 497 local names recovered |

## Other verified behavior

- Teacher adds, renames, edits, archives and restores local entries. Local marks stay in staff. CSV preview writes nothing. Invalid rows, mixed sources, oversized files and 501-row input leave staff unchanged. Quoted names, separators, duplicate handling, active-only export and formula prefixing are covered. The protective apostrophe stays in the reimported name.
- Local invitation codes stay in staff. Platform codes use `private:<id>.invite`. Replacement, wrong pupil, archive, restore and competing redemption were checked. No account is created.
- The 14-day view includes leap day and both endpoints. Group filters, day selection, prior and next periods, scoped deep links, rescheduling, same-time edits and cancellation preserve lesson identity. Conflicts leave the saved state intact. Recording URLs are escaped read-only HTTPS values. Non-HTTPS URLs and credentials are rejected.
- Attendance changes preserve unrelated fields. The atomic guard can initialize an empty staff record. Missed lessons omit cancellations. Study, Work and Inbox receive the selected pupil or topic parameters. The last matching submission hides the reminder, redo restores it and attendance remains intact.
- Repeated requests from one pupil are rejected. Two teacher confirmations in either order produce one winner. Archiving the candidate aborts the batch. Current and past times are blocked. Late CSV completion after disposal does not import or redraw the old module.

## Pending HQ checks

Real file:// IndexedDB persistence, concurrent tabs and consent withdrawal, native file selection and saving both CSV parts, keyboard focus and drafts, both themes at 1440 and 390 px, and navigation in the assembled shell. Parent and assistant mounts were direct probes. The current shell exposes office to teacher and student only. No browser, external recording or real authentication was exercised.

## Вопросы владельцу

1. Должен ли преподаватель выбирать одну из заявок или свободное время сразу закрепляется за первым учеником?
2. Если у двух учеников совпадают имя и группа, достаточно ли пропустить повтор при импорте или нужно предложить добавить тёзку отдельно?
3. Достаточно ли хранить добавленных через CSV учеников только в журнале или им нужны отдельные кабинеты?
