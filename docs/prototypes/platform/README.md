# ddphys · Physics classroom

[Open the prototype](index.html) · [Lesson research](FOXFORD.md) · [Award winners and peers](AWARDS.md) · [Design and references](DESIGN.md) · [Room workflows and tests](SCENARIOS.md) · [Physics ideas](IDEAS.md)

Open `index.html` in Chrome or Edge. Student and teacher roles share data in one browser profile. The file runs offline without a build, server, account, API, or network fonts. Use fictional data. If the browser blocks storage, changes last for the session. **«Сбросить данные»** clears this prototype's data.

Open [the lesson view](index.html#school) directly or select **«Открыть занятия и домашние задания»**. Choose a lesson in the left list, or use **«Все занятия»** on a phone. Switch between lesson, homework and theory. Select **«Все варианты»** for the other workflows.

Student home offers **«Экспедиция»**, **«Самиздат»** and **«Оптика»** above the six previous tools. See [three interaction studies](SCENARIOS.md#three-ways-to-work). The first lets students defer a task, the second keeps a note alongside the solution, and the third has a rotary selector and reading guide.

[Phone lesson](evidence/390-light-school-cover.png) · [Desktop vector exercise](evidence/1440-light-school-lab.png)

## Assignment to teacher feedback

1. Select **«Учитель» → «Новый урок»**. Give the lesson a recognizable name, choose group **10A** and **«Только задача про башню»**, set a deadline and select **«Опубликовать урок»**.
2. Switch to **«Ученик»**, find the assignment, and select **«Начать работу»**. Submit **3** seconds, open one hint, then submit **2,3**. The attempt costs 4 XP and the hint costs 5 XP, leaving **20 − 4 − 5 = 11 XP**.
3. Select **«Взять пример» → «Отправить на проверку»**. Switch back to the teacher. In **«Проверка работ»**, mark the notebook photo, choose **2 из 3**, enter a comment and save. The next submission opens automatically.
4. Switch to the student and reopen the work through **«Последние комментарии учителя»** on the home page. Check the score, marker, comment and **11 XP**. Submit a corrected photo to put it back in the queue.
5. In **«Занятия»**, find the topic and open a recording chapter. In **«Опыты»**, compare two throws without grading.

## Four visual choices and ten homework workflows

The visual selector offers **«Студия»** (blue diagram poster), **«Плакат»** (bold orange and diagonals), **«Волна»** (green and thin diagram lines) and **«Резонанс»** (Lissajous display with **«2 ∶ 3»** and **«Фаза»** controls). All four use the same homework workflow.

Open an assignment and use the room shelf to change how you work through the same tasks. All ten rooms share the standard answer, hint, XP and photo-review flow.

| Room | What it changes |
| --- | --- |
| [«Верстак»](evidence/bench.png) | Sketch, measure on the sketch grid and reorder calculation steps. |
| [«Монтажная»](evidence/cut.png) | Scrub a motion sketch, loop a segment and revisit a task with an error. |
| [«Скалодром»](evidence/wall.png) | Choose and follow a route through tasks. |
| [«Бюро»](evidence/case.png) | Link a given quantity to the unknown and record a hypothesis. |
| [«Диспетчерская»](evidence/dispatch.png) | Plan a short task sequence around available time and energy. |
| [«Эфир»](evidence/air.png) | Scan task status and return through an error log. |

**«Атлас»** lists assignments, deadlines and progress. **«Траектория»** opens tasks from points on an arc or a text list. In **«Баллистика»**, change the angle and select **«Пуск»**. Dots in this experiment show positions at 0.2-second intervals. It uses *g* = 9.81 m/s². Use *g* = 10 m/s² for **«Бросок с башни»**, as specified in its problem statement.

## Prototype scope

| Area | Available in the demo | Scope |
| --- | --- | --- |
| Home | Upcoming work, deadlines, class and teacher comments | Dates are relative to first launch. The class is fictional. |
| Course | Lessons, notes, recording, progress and homework | Two demo lessons and teacher selections. |
| Homework | Grade numeric, multipart and choice answers. Reveal hints, retry, read worked solutions, correct errors and attach photos. | Answers and files stay in the browser. The HTML includes answer keys. |
| «Занятия» | Schedule, recording chapters, playback and polls | Simulated broadcast and recordings. External recordings require a URL and internet access. |
| «Мои результаты» | Topic recommendations, practice, XP, rank and awards | Peers are fictional. Progress stays in one profile. |
| «Группы» | Create a group, open an invitation and view work status | Invitations use the same file and profile. Delivery and authentication require a backend. |
| «Проверка работ» | Queue, numbered photo markers by pointer or keyboard, scores, comments and revisions | The example scale is 0–3. Saved reviews are read-only. |
| «Новый урок» | Title, note, recording link, group, deadline and selection from eight preset tasks | Task authoring and live publication are outside the demo. |
| «Опыты» | Two projectile exercises and playback in «Баллистика» | Experiments award no grades or XP and collect no statistics. |

## Ten course experiments

The first two are implemented. Students predict an outcome, change one condition and see where their prediction breaks. Experiment responses leave homework results unchanged. The other eight are proposals with preliminary effort estimates.

| Experiment | Learning goal | Effort | Quick test |
| --- | --- | --- | --- |
| 1. «Предскажите дальность» | Identify when complementary launch angles give equal range. | Low | Choose 30°, 60° or a tie, compare trajectories, then repeat from the tower. |
| 2. «Проверьте решение» | Find a hidden assumption in a short solution. | Low | Stop the tower throw at twice its ascent time and locate the ball relative to the ground. |
| 3. Missing frame | Infer acceleration from marker spacing. | Low | Restore one missing position in a sequence sampled at equal intervals. |
| 4. Pause at the apex | Distinguish velocity from acceleration. | Low | Draw both vectors before revealing them. |
| 5. Moving observer | Change reference frame. | Medium | Show one throw from fixed and moving cameras. |
| 6. Two crossings | Explain both equation roots. | Low | Move a height line and mark both crossing times. |
| 7. Different gravity | Isolate the effect of gravitational acceleration. | Low | Compare the same throw at *g* = 5 and 10 m/s². |
| 8. Where did the energy go? | Check conservation of energy. | Low | Find the impossible frame among three pairs of kinetic and potential energy bars. |
| 9. Inverse problem | Recover initial conditions. | Medium | Infer the initial velocity vector from three timed positions. |
| 10. Over the wall | Satisfy clearance and range constraints. | Medium | Choose an angle that clears a wall and lands in a target zone. |

## Sources and pilot decisions

The source snapshot includes a catalog, lessons, recordings, homework, grading, hints, local progress, photos and a draft editor. The published catalog lacked the demo course when checked. The prototype uses the repository demo's statements, diagrams, hints, answers, tolerances and worked solutions. The owner's description supplied platform requirements because the linked Claude prototype was unavailable. Font and KaTeX license details are embedded in the HTML. [Source snapshot](https://github.com/ddphys/edu/tree/fda805bbfb90a200378245febc5d7d45f091b1eb)

PR #55 proposes invite-based accounts, roles, PostgreSQL, content versions, task states, a journal, attachments and a teacher API. Vercel still uses browser storage by default in the reviewed proposal. The offline prototype is independent of the PR and carries no server credentials. [PR #55](https://github.com/ddphys/edu/pull/55)

For a pilot, first rehearse assigning work, submitting photos and reviewing them with a closed invited group on PostgreSQL. Before adding analytics, verify group boundaries, file access, version history, comment delivery and resubmission. Decide whether to adopt PR #55, where to host private material, photo retention, late work, review changes and how resets affect ranking. The score scale and class rank are demo values. The school still needs to approve its rules.

Progress keys on the course task ID. Reusing a task in another assignment earns XP once. Photo scores and ungraded corrections leave task XP unchanged.

## Verification

- **812 offline checks passed in both Chrome and Edge.** The suite covered 35 screens and 203 checks in each of four viewport/theme configurations at 1440 × 900 and 390 × 844. It checked assignment navigation, exact photo marker placement, comments and XP persistence after reload. It also covered both lessons, invitations, search, the class poll, recording links and seeking, retry practice, both experiments, «Атлас», «Траектория» and «Баллистика». The main path loaded its images and showed no horizontal overflow, unexpected HTTP requests or console errors.
- **152 additional Edge inspections** covered the current platform file at 1440 px and 390 px in light and dark themes. Each run included ten workflows, task and photo views, a direction-of-motion exercise, sliding friction and progress after reload. The expedition's wrong answer, the booklet's hint and the optical dial's correction yielded 11 XP on one task. These checks verify browser behavior. The room study and each pedagogical test are proposed. Real-phone use, external video, simultaneous users and server deployment remain unverified.

[Student home](evidence/home-1440.png) · [Teacher review](evidence/review-390.png) · [Student feedback](evidence/feedback-390.png) · [Experiment](evidence/experiment-1440.png)
