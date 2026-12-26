# DDFizz research and decision bank

**Start with a complete homework cycle.** Invite two fictional pupils. Draft a task, publish it and assign it to one pupil. Revise the key, then reopen the first assignment and replay a lost reply. Check that the original grade and progress survive. Try the optional study tools separately.

| Decision | Compare |
| --- | --- |
| Data and access | [01 Database](#01-database) · [02 Sign-in](#02-sign-in) · [06 Retries](#06-retries) |
| Teacher tools | [03 Revisions](#03-revisions) · [04 Task editor](#04-task-editor) · [05 Bulk entry](#05-bulk-entry) · [08 Assignment coverage](#08-assignment-coverage) |
| Study routine | [07 Resume](#07-resume) · [09 Spacing](#09-spacing) · [10 Recall](#10-recall) · [15 Planner](#15-planner) |
| Exam preparation | [11 Formula atlas](#11-formula-atlas) · [12 Conditions](#12-conditions) · [13 Mock papers](#13-mock-papers) · [14 Written solutions](#14-written-solutions) · [16 Practice sets](#16-practice-sets) |
| Interface | [17 Lesson layout](#17-lesson-layout) · [18 Motion](#18-motion) |
| Physics practice | [19 Motion graphs](#19-motion-graphs) · [20 Measurements](#20-measurements) |

These are **reversible proposals**. Public guides describe workflows. Studies test specific populations and tasks. Neither establishes a benefit for DDFizz. Each **Test** below describes a decision rule, including proposed thresholds. No learner trials ran. Use synthetic examples locally. Any future work with learners, real records or a hosted service needs separate approval.

Keep the teacher’s assigned keys, raw attempts and diagnosis private. A skipped assignment reveals no solution. Standalone practice may use inspectable original examples. Never put a teacher’s bank in those modules. Preserve the current site and approved course content.

## Data and access

### 01 Database

**Use one Node process and a local SQLite file.** One teacher can run this without a separate service. [SQLite allows one writer at a time](https://www.sqlite.org/lang_transaction.html). Prefer PostgreSQL if multiple machines must write or class bursts exceed the agreed response time. A disk failure can also destroy local backups.

**Test** — Send a burst of 5,001 synthetic actions, interrupt a write and replay a lost reply. Restore a snapshot to a fresh path. Require one matching receipt per committed action, correct progress and [clean integrity and foreign-key checks](https://www.sqlite.org/pragma.html#pragma_integrity_check). Before any move, verify off-device recovery and reconcile credential changes since the snapshot. After a database switch, test one additional write and reverse migration against all 5,002 IDs.

### 02 Sign-in

**Give each pupil a single-use invitation.** [Stepik](https://help.stepik.org/article/54746) distinguishes single-use links from reusable ones. A shared class code saves setup time but travels easily. Keep a stable pupil ID across password changes. Borrow [OWASP’s expiry and single-use controls](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html) and [check authorization on every request](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html). The local link lasts ten minutes. Whoever redeems it first gets access.

**Test** — Race two redemptions. Exactly one should succeed. Try expired and replaced links, another pupil’s work and a teacher export. Deny each. Revoke active sessions and repeat in both browsers. Session revocation alone leaves the password usable. Require verified identity, account suspension and a recovery process before remote enrollment.

### 06 Retries

**Keep a receipt and refresh current progress.** The [HTTP retry rule](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2) and [Stripe’s saved-reply pattern](https://docs.stripe.com/api/idempotent_requests) explain why disabling a button cannot resolve a lost response. Commit a student action, progress and receipt together. Reuse its ID only for identical input. A replay reports what happened then. The latest assignment tells the learner what to do now.

**Test** — Lose a wrong-answer reply, reopen storage and retry. Count one error. A new ID adds a second error. Changed input under the old ID must fail with 409. Solve in another tab while the original reply is delayed. Both views must show the solve when refreshed. If reads cost too much, compare a revision check before changing the receipt policy.

## Teacher tools

### 03 Revisions

**Pin the published version at assignment.** [Moodle](https://docs.moodle.org/501/en/mod/quiz/question) offers a fixed question or the latest one. [Yandex Textbook](https://yandex.ru/support/education-primary-school-teachers/ru/teachers-concepts/edit-issue-delete) restricts ordinary edits once work starts. Pinning earlier also protects pupils who have yet to open a task. A new draft pauses issuance. A mistaken old key still needs teacher review.

**Test** — Assign v1, save v2 and attempt a stale publish. Require 409, unchanged v1 grading and no draft exposure. After publication, assign v2 twice and require one new copy. If late arrivals must receive v1 during editing, offer an explicit prior-release preview and recheck that release at confirmation.

### 04 Task editor

**Keep prompt, answer and hints together.** [Open edX](https://docs.openedx.org/en/latest/educators/how-tos/course_development/exercise_tools/manage_numerical_input_problem.html) handles tolerance in its numerical editor. [Stepik](https://help.stepik.org/article/54796) separates numeric and choice exercises. For repeated layouts, retain empty slots and reset answers. A full duplicate saves more typing but can preserve a wrong key. A guided wizard adds steps and may help when review errors recur.

**Test** — Time ten mixed tasks through preview, repair and reopening. Change the requested unit from metres to centimetres for 2.5 m. Accept 250 and reject 2.5. Check both tolerance boundaries, one value beyond and a replaced choice. Keep the shortcut only for a median time saving of at least 20% with all ten tasks intact and zero grading or disclosure errors.

### 05 Bulk entry

**Preview a tab-separated sheet or a supported course file pair.** [Stepik](https://help.stepik.org/article/54824) limits its CSV path to test items. Tabs reduce decimal-comma ambiguity. Apply [quoted-field rules](https://www.rfc-editor.org/rfc/rfc4180#section-2) to embedded separators and line breaks. Join public tasks and private answers by ID. Reject missing keys and unsupported media. Import only unpublished drafts.

**Test** — Submit 99 valid rows and one broken row, then simulate a late write failure. Each should leave zero new drafts. A lost confirmation and two identical retries should produce one batch. If correcting one independent row takes over two minutes, compare [Kahoot’s explicit omission option](https://support.kahoot.com/hc/en-us/articles/115002812547-How-to-import-questions-from-a-spreadsheet-to-your-kahoot) with a revised preview count. Keep linked courses atomic.

### 08 Assignment coverage

**Start with the task for a group and the pupil for tutoring.** [Uchi.ru](https://help.uchi.ru/article/class_management_16) documents recipient selection, [Google Classroom](https://support.google.com/edu/classroom/answer/6020265?hl=en) supports subsets and [Khan Academy](https://support.khanacademy.org/hc/en-us/articles/360031122951-How-do-I-use-the-Assignments-report) separates unassigned from unfinished work. A blank can be deliberate. Keep the pupil, task and version visible through confirmation.

**Test** — Of eight pupils, seven need one revision and one needs an alternative. Omit one intended recipient. Both views must identify the exact omission without adding the exception. Refresh after changing filters or version. Cancel stale choices. Prefer the faster accurate route for the teacher’s usual mix. Keep each assignment explicit.

## Study routine

### 07 Resume

**Name the last opened pending assignment in either view.** [Uchi.ru](https://help.uchi.ru/article/personal_account_management_8) highlights the next card. [edX](https://support.edx.org/hc/en-us/articles/360000396027-Return-to-where-you-were-working-in-a-course) also documents a fallback through the course outline. Keep free access to the list. A recent glance can point to the wrong homework. A solved example should never replace an unfinished bookmark.

**Test** — Accept heat, reject power and reload after viewing a solved example. One action should return to the first editable field with the requested hint. Mark accepted parts without attaching a check to a stale draft. If the bookmark is invalid or the shortcut leads astray, show the list. Require explicit resumption for skipped work.

### 09 Spacing

**Begin with fixed gaps of 1, 3, 7 and 14 days.** This adaptation of [Leitner boxes](https://skyeng.ru/magazine/es/lentyay-ili-geniy-kak-kartochki-vzryvayut-vash-ispanskiy-slovar/) gives review days 1, 4, 11 and 25 after uninterrupted success. Reset a missed card to tomorrow. An adaptive alternative can distinguish lapses and prior history. [Anki’s FSRS guide](https://docs.ankiweb.net/faqs/frequently-asked-questions-about-fsrs) illustrates the extra scheduling choices. These proposed settings leave the pilot free to compare simpler algorithms.

**Test** — Answer a May 4 card incorrectly on May 9. Require one appearance on May 10, including after reload or a retry. Check local midnight and travel. After 28 equal-budget days and seven days off, prefer adaptation only for at least five percentage points more unaided solutions on unfamiliar problems, a 95% confidence interval for the gain above zero and no extra median study time.

### 10 Recall

**Ask for a prediction before revealing the method.** [Umschool](https://umschool.net/free/interaktivnye-trenazhery/ekzamen-oge/predmet-physics/) offers formula assembly. [Oak](https://www.thenational.academy/teachers/programmes/physics-secondary-ks4-higher-ocr/units/forces-make-things-change/lessons/forces-in-two-dimensions) highlights confusion between force and velocity. Try a cart travelling left with 9 N right and 3 N left. At 2 kg its acceleration is 3 m/s² right. A missing-word cue helps a stuck learner but may reveal the law. Choice is quicker, and [retrieval experiments](https://pubmed.ncbi.nlm.nih.gov/24059563/) challenge a blanket preference for typing.

**Test** — Match time and feedback. After seven days use three new questions. Score first attempts on force balance, value, unit and reasoning. Keep free prediction only for at least ten percentage points more full-credit responses with completion falling at most five points versus choice.

### 15 Planner

**Offer one task that fits now and a weekly view for conflicts.** [Seneca](https://help.senecalearning.com/en/articles/13972891-seneca-revision-planner-your-personalised-ai-study-plan) uses timed daily goals. Adapt [Anki’s daily limit](https://docs.ankiweb.net/manual/deck-options#daily-limits) so a missed day never inflates today’s minutes. A queue can consume the only long slot with quick work. Reserve it for the longest required task that cannot move.

**Test** — Fit a 15-minute problem and a five-minute check before Thursday. Give Tuesday 15 minutes and Wednesday five. After a missed Tuesday flag a 15-minute shortage. Two ten-minute slots also fail for the indivisible problem. Reject any design that silently moves deadlines, blocks direct work or hides conflicts. Prefer fewer manual edits, with the week view winning ties.

## Exam preparation

### 11 Formula atlas

**Index the study cards by topic, symbol and reviewed code.** Keep the year and teacher review status next to every mapping. Check the current physics codifier in [FIPI’s 2027 materials](https://fipi.ru/ege/demoversii-specifikacii-kodifikatory) before counting coverage. The study atlas goes beyond exam-provided reference data. [Foxford](https://foxford.ru/wiki/fizika/vtoroy-zakon-nyutona) uses R for resultant force. It also denotes the gas constant elsewhere. [Oak](https://www.thenational.academy/teachers/programmes/physics-secondary-ks4-foundation-aqa/units/forces-make-things-change/lessons/newtons-second-law) emphasizes the resultant.

**Test** — Find M01, M18 and T04 within two selections on a phone and desktop. Search R and distinguish the quantities by unit. For a 2 kg cart, change +6 N to +6 N and −4 N together. Acceleration must change from +3 to +1 m/s². Fall back to individual cards if lookup masks a condition.

### 12 Conditions

**Change one fact after a worked example.** Ask which law still applies and why. [Physics comparison research](https://aaalab.stanford.edu/assets/papers/2016/InventingVsCompareContrast_Accepted_FullRef_2016-04-26.pdf) supports seeking one explanation across cases. A beginner may benefit more from a sequential example or an inverse calculation. At constant +3 m/s for four seconds, displacement is +12 m. Knowing only the initial speed leaves [average velocity](https://openstax.org/books/university-physics-volume-1/pages/3-1-position-displacement-and-average-velocity) unresolved.

**Test** — Give six new cases the next day. Include two each where the rule applies, a condition fails or a fact is missing. Count correct verdicts with reasons. Keep contrast only if learners average at least one extra correct case versus each alternative and routine accuracy falls at most five percentage points versus examples alone.

### 13 Mock papers

**Separate a running clock from a pausable sprint.** [Foxford’s 2026 rehearsal](https://foxford.ru/exam-rehearsals/15548) illustrates a full paper. [Albert](https://help.albert.io/en/articles/1885063-how-do-timed-assignments-work) documents the risk of leaving a timer running. The lab’s mixed set has 15 questions and the sprints have three each. Neither measures full-paper pacing. Check [FIPI](https://fipi.ru/ege/demoversii-specifikacii-kodifikatory) for the intended exam year before adopting question positions or scoring rules.

**Test** — Save a flag and answer with ten minutes left. Return after three minutes and expect seven left. Return after eleven and expect a locked, readable attempt. An explicitly paused sprint must lose no time. Disable any mode that loses saved work. If time resets, keep untimed practice. Send unsupported answer formats and written reasoning to teacher review.

### 14 Written solutions

**Ask pupils to identify the line that justifies each step.** [FIPI’s 2026 student guide, pp. 15–16](https://doc.fipi.ru/navigator-podgotovki/navigator-ege/MR_fizika_ege_2026.pdf#page=15) covers frames and model assumptions. [Foxford](https://foxford.ru/ege/fizika) describes expert comments on written work. Checklists save teacher time yet can reward box ticking. Compare self-check alone with selective teacher review of uncertainties and one demanding solution per set.

**Test** — Plant six omissions and include six valid alternatives. Require all omissions and zero false demands. If later approved, compare 12 unfamiliar problems a week later with the reviewer blinded to group. Keep selective review for at least two more complete explanations per 12 and at most five minutes of teacher time per set. Keep scoring private.

### 16 Practice sets

**Let a teacher pin examples and fill remaining slots by skill.** [Umschool](https://umschool.net/free/probniki/physics/) offers fixed papers. [Oak](https://www.thenational.academy/teachers/lessons/velocity-time-graphs-acceleration-and-distance-travelled-a-v-t) pairs acceleration and distance from velocity graphs. [Moodle](https://docs.moodle.org/502/en/Building_Quiz#Adding_a_random_question) warns that random selection can exhaust a pool. Count each task family once. Keep student-created practice separate from assigned work. Link to [FIPI’s open bank](https://fipi.ru/ege/otkrytyy-bank-zadaniy-ege) and use only original or cleared material.

**Test** — Request two acceleration and two distance tasks. If only three distinct families match, show 3/4 and retain pins. Compare ten matched sets. Keep guidance only if median time through A4 preview drops at least 20% versus manual selection, with exact counts, legible diagrams and matching order. Block any print with duplicates, hints or keys.

## Interface

### 17 Lesson layout

**Put one unambiguous homework shortcut above the course list.** Keep covers as the control. A [Foxford-style split view](https://foxford.ru/faq/faq_courses_class) makes switching lessons easier but [Open edX](https://docs.openedx.org/en/latest/community/release_notes/sumac/default_sidebar_nav.html) reports sidebars crowding content under some width limits. If multiple lessons need work or saves are unreliable, keep the list alone. Avoid inferring homework from video viewing.

**Test** — Compare 320, 390 and 1280 CSS pixels in both themes at normal and doubled text size. Require one activation to eligible homework, zero wrong destinations and no extra steps for older lessons. Reject clipped formulas, obscured focus and normal text below [4.5 to 1 contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). Restore the gallery with contrast corrections if the shortcut fails.

### 18 Motion

**Compare instant, brief and deliberate feedback.** Try 70, 110 and 150 ms for tile, result and chevron cues in brief mode. Adapt [Carbon’s timing scale](https://carbondesignsystem.com/elements/motion/overview/#duration) and honor [reduced motion](https://www.w3.org/WAI/WCAG22/Techniques/css/C39) with instant changes. Status text should appear immediately. [Research on animated search pages](https://arxiv.org/abs/2211.11993) suggests distraction can distort speed measurements.

**Test** — Toggle twice within 100 ms. Require a closed panel and visible focus. Follow [modal keyboard guidance](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) for Tab in both directions, Escape back to the opener and focus on a selected task. Compare ten exercises per setting on phone and keyboard. Prefer brief cues only for fewer wrong resumptions with no extra retries. Default to instant if uncertain.

## Physics practice

### 19 Motion graphs

**Reconstruct a journey from a graph and draw another from words.** [Oak](https://www.thenational.academy/teachers/programmes/combined-science-secondary-ks4-higher-aqa/units/measuring-and-calculating-motion/lessons/velocity-on-displacement-time-graphs-vs-t) distinguishes negative position from negative velocity. [Mathematics Assessment Project](https://www.map.mathshell.org/lessons.php?collection=8&unit=8225) pairs stories and graphs. Fixing a planted error takes fewer inputs but may reward recognition. Provide a [text alternative and vertex table](https://www.w3.org/WAI/tutorials/images/complex/) for every graph.

**Test** — Moving from −6 m to −2 m in two seconds gives +2 m/s despite both positions being negative. Include a crossing of zero with no reversal. Require the same scoring by keyboard and screen reader. Keep reconstruction only if at least 80% of first attempts are fully correct in each direction on unfamiliar work and each beats an equal-time worksheet by at least ten percentage points.

### 20 Measurements

**Link scale reading, SI conversion and experiment choice.** [Foxford](https://foxford.ru/wiki/fizika/pryamie-izmereniya) covers scale divisions and reporting uncertainty. [AQA’s practical](https://filestore.aqa.org.uk/resources/physics/AQA-8463-PRACTICALS.PDF#page=49) separates length and extension. Independent drills are cheaper. A simulator adds calibration work. For a ten-gap interval from 1 to 2 N, the sixth gap gives 1.6 N. With half a division of uncertainty, report (1.60 ± 0.05) N.

**Test** — Accept 1.6 and 1.60 numerically, check reporting precision separately and reject 1.65 as the pointer reading. Adding 0.2 cm to both 11.4 and 15.4 cm leaves extension at 0.040 m. Compare loads on the same spring. After a week, keep linked practice only for at least ten percentage points more pupils passing all skills unaided with no loss in conversion accuracy.
