# Homework design comparison

Double-click [index.html](index.html) to open the self-contained offline prototype.

The file opens in [the lesson workspace](index.html#school). Choose the lesson, read the notes, start a problem and return to its photo status from the list. The lesson hierarchy follows [Foxford's public guide](https://foxford.ru/faq/faq_courses_class). Separate links for answer progress and teacher review apply the [GOV.UK task list pattern](https://design-system.service.gov.uk/patterns/complete-multiple-tasks/). **«Все варианты»** opens the other nine workflows. Use **«Варианты 0–5»** to return to the [original comparison](index.html#classic).

[Desktop](evidence/1440-light-school-cover.png) · [Phone problem](evidence/390-dark-school-question.png) · [Flight](evidence/390-dark-school-lab.png) · [Slope](evidence/1440-dark-school-slope.png)

## Three ways to work

Switch directly using the three names above the work. These are design experiments. Each opens the same six demo tasks and shares grading. Route choices, reading marks and the line guide stay in this tab until refresh. The references informed the interaction concepts. All artwork here is original code.

| Opening | Student action | How to judge it |
| --- | --- | --- |
| [Экспедиция](index.html#field) | Preview one task against a changing landscape, set it aside without losing XP, open the complete route or work in the field journal. | Can students identify the next unsolved task and come back to a deferred one? The reference is the serialized climb in [Dawn Wall](https://awards.journalists.org/entries/dawn-wall/), an Online Journalism Awards finalist. |
| [Самиздат](index.html#press) | Leaf through an illustrated publication, clip part of the text, annotate it, place one bookmark and bring the note into the solution. | Can students extract the relevant given and return to it without copying the whole question? See the illustrated narrative [The Boat](https://www.matthuynh.com/stories/theboat-9rw43). |
| [Оптика](index.html#optic) | Rotate the dial, choose a numbered position directly or use the arrow keys, then move a reading guide over the working page. | Can students pick a task and track the line they were reading? The reference is the turning globe in [Radio Garden](https://www.dutchdesignawards.nl/en/gallery/radio-garden/), a Dutch Design Awards nominee. |

Direct links select a starting view on page load. Switch with the top bar in an open file. The previous six tools remain available from the assignment overview.

| Preview | Desktop | Phone |
| --- | --- | --- |
| Экспедиция | [Light](evidence/field-1440-light.jpg) · [Dark](evidence/field-1440-dark.jpg) | [Light](evidence/field-390-light.jpg) · [Dark](evidence/field-390-dark.jpg) |
| Самиздат | [Light](evidence/press-1440-light.jpg) · [Dark](evidence/press-1440-dark.jpg) | [Light](evidence/press-390-light.jpg) · [Dark](evidence/press-390-dark.jpg) |
| Оптика | [Light](evidence/optic-1440-light.jpg) · [Dark](evidence/optic-1440-dark.jpg) | [Light](evidence/optic-390-light.jpg) · [Dark](evidence/optic-390-dark.jpg) |

## Original comparison

**For the six controlled variants, start with 3, «Студия».** The problem and diagram are easy to scan, and the answer has one primary button. The blue cover, lesson title, and task list keep the connection to the course. This is a design assessment. Students have yet to compare the variants.

Layout is the main issue. The abrupt font change reinforces the impression that the lesson has ended. On the same task, switch from 0 to 1 to compare typography and from 0 to 2 to compare layout. The selected task and progress carry over.

| Variant | Changes |
| --- | --- |
| 0 · Исходный | Blue cover and continuous task feed. Task navigator on the left, progress strip on mobile. |
| 1 · Шрифты | Same page with a choice of Manrope and Golos Text, Source Serif 4 and Golos Text, or Golos Text and Source Serif 4. |
| 2 · Компоновка | Original Unbounded and system font. Plain list, one task per screen, progress on the right. |
| 3 · Студия | Manrope and Golos Text. Blue cover with a diagram and a task list beside the work area. |
| 4 · Журнал | Source Serif 4 and Golos Text. On wide screens, the diagram sits beside the text, with task numbers above. |
| 5 · Панель | Golos Text and Manrope. Dark navigation panel, compact diagram, and separate answer field. |

**«Твоя работа»** saves answers in this browser. Items marked **«Пример»** show hints, errors, review, and results without changing your work. Try attaching a photo to task 6. **«Печать»** opens the browser print dialog.

## Six additional workflows

The workflow selector appears above the start screen, in addition to the six comparison variants. Each workflow uses the same assignment and grading.

| Workflow | Interaction |
| --- | --- |
| «Монтажная» | Scrub a schematic, use «Начало» and «Конец» to loop a segment, and revisit a marked error with «К ошибке». |
| «Эфир» | Use «Сводка» and the error log to revisit a task or explanation while preserving typed input. |
| «Бюро» | Link a given to the unknown and compare an optional hypothesis with the worked solution. |
| «Скалодром» | Tap holds to order tasks or choose a preset route. |
| «Диспетчерская» | Choose available time and energy, then edit the suggested task route. |
| «Верстак» | Fill «Дано» and «Найти», sketch, and reorder calculations before opening «Ввести ответ». |

## Why homework feels secondary

1. At 1440 × 900, a 444 px lesson poster precedes a 442 px blue cover that repeats familiar information. The start button begins at y = 893 px.
2. The lesson and cover headings use Unbounded at 54 and 40 px. The task heading switches to a 21 px system font. On mobile, heading and body text are nearly the same size at 18 and 17 px.
3. The header and lesson start 284 px from the left edge. The 224 px task navigator starts 32 px from that edge, visually detached, and repeats the solved count.
4. The open task and the next task use identical light rounded panels, making it hard to see where to continue.
5. The white 480 × 220 diagram contains substantial empty space and stands out sharply in dark mode. The new variants adapt diagram contrast to the theme.
6. Hint and skip controls look alike. Their 14 px gray text is hard to read on the pale background.
7. At 390 × 844, the first task starts near y = 221 px and the hint appears at y = 772 px. The progress strip has a 22 px tap target.

## Original lesson and screenshots

During review, the [demo course URL](https://ddphys.vercel.app/#/course/demo) opened [«Курс не найден»](evidence/live/demo-unlisted-1440.png). The published catalog listed one other course. To open the demo lesson, the browser's catalog response was amended only with the demo course ID. The site served the interface, diagrams, and lesson material. This was a browser-only override.

| Screen | 1440 px | 390 px |
| --- | --- | --- |
| First lesson of the published course | [Solve](evidence/live/published-solve-1440-light.png) | [Solve](evidence/live/published-solve-390-light.png) |
| Demo lesson, light theme | [Lesson](evidence/live/demo-preview-lesson-1440.png) · [Cover](evidence/live/demo-preview-cover-1440-light.png) · [Solve](evidence/live/demo-preview-solve-1440-light.png) | [Lesson](evidence/live/demo-preview-lesson-390.png) · [Cover](evidence/live/demo-preview-cover-390-light.png) · [Solve](evidence/live/demo-preview-solve-390-light.png) |
| Demo lesson, dark theme | [Cover](evidence/live/demo-preview-cover-1440-dark.png) · [Solve](evidence/live/demo-preview-solve-1440-dark.png) | [Cover](evidence/live/demo-preview-cover-390-dark.png) · [Solve](evidence/live/demo-preview-solve-390-dark.png) |

## Verification

All six variants share the first demo lesson's six tasks, diagrams, answers, hints, solutions, and XP rules. The maximum is **75 XP**. Variant 0 reproduces the main flow and styling. The comparison controls, examples, and simulated grading are prototype features.

- **24 offline combinations passed in both Chrome and Edge** across six variants, 1440 × 900 and 390 × 844, and both themes. Checks covered invalid format, wrong answers, two hints, minimum XP, locking a correct field, single and multiple selections, graphs, and worked solutions. Photo checks covered upload, pending status, sample teacher markup, and corrected resubmission. The recorded score was **3 + 16 + 4 + 10 + 10 + 20 = 63 XP**.
- **156 Edge inspections passed** on the current comparison file at 1440 and 390 px in both themes. Each run covered the opening, overview, entry, work and photo views of all ten workflows. It also checked the ungraded velocity and friction exercises and progress after reload. A wrong answer in the expedition, a hint in the booklet and a correction on the optical dial produced **11 XP** once.
- All images loaded. No horizontal scrolling, external requests, or console errors were observed. Mobile testing used browser emulation. Physical phone and student testing remain open.

Photos stay in the browser. Rankings and teacher reviews use sample data, and teacher accounts are unavailable. Use fictional data. **«Сбросить данные»** clears this prototype's data. The file includes answers and license information for the fonts and KaTeX.
