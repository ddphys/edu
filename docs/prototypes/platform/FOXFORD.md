# Foxford student flows for DDPHYS

Give each physics lesson one destination. Let students reach it by date, topic or unfinished problem. This is a DDPHYS proposal based on the public walkthroughs below.

## Documented by Foxford

English labels translate the guides. Links point to public sources. Dashboard paths are destinations named in help, never opened here.

1. **Home** shows three favorite or frequently visited courses. Bookmark a course from Home or Progress. The upcoming schedule supports joining an ongoing lesson directly. Daily work includes homework and completed items. Updates appear as stories. [Home redesign](https://foxford.ru/new-daily-plan)
2. **Classes** (/dashboard) → available courses → sort by subject → course → lessons, homework and theory. Check Archive for a missing course. The subject control changes sides by account type. [Course finder](https://foxford.ru/faq/faq_courses_wheretofind)
3. **Schedule** (/dashboard/calendar) → event → Go to lesson → lesson page. The left column lists course topics and dates. The right holds the broadcast action, homework and theory. Joining opens 15 minutes before class. Homework and theory unlock after the broadcast. [Course entry and release rules](https://foxford.ru/faq/faq_courses_class)
4. **Replay** follows Classes → course → select lesson on left → recording beneath the topic. Publication can take 24 hours. A finished lesson can therefore have available homework while the recording is pending. [Recording guide](https://foxford.ru/faq_do_dsh/zapis_courses)
5. **Home School** uses Schedule → lesson → Homework (grades 1–6) or Do homework (7–11). Live students can ask questions in chat and solve board problems. Tests score automatically. Staff review extended answers. Students can find reviewer comments by email, in the course or in Progress. [Homework entry](https://foxford.ru/faq_dsh_support/faq_dsh_homework) · [Illustrated student day, live and recorded variants](https://foxford.ru/home-school/learning-process) · [Feedback](https://foxford.ru/faq_dsh_support/faq_dsh_feedback)
6. **Progress** → Courses or Individual lessons. Courses offers a period filter above the list, attendance including replays, required problems solved against total and a short assessment. Reports begin after study starts. [Progress overview](https://foxford.ru/progress-faq)
7. **Course progress** → lesson rows. Topic opens the course. Attendance has a separate mark. Classwork and homework counts open their respective problems. Hover reveals correctness details. A warning flags fewer than two-thirds correct. The table excludes assessments. Below it, each To do card opens an assignment. [Screenshot guide with table, hover detail and homework cards, in that order](https://foxford.ru/progress-faq/course-progress-page)
8. **Tutoring only** offers Classes → tutoring course → latest completed lesson, Assignments (/dashboard/objectives/coach-tasks), or virtual classroom → Tasks. The classroom supports shared documents and a whiteboard. [Tutor homework](https://foxford.ru/faq/faq_rep_homework) · [Student classroom manual with embedded tutorial](https://foxford.ru/faq/classroom-manual-pupil)

## Illustrated lesson and homework

Foxford's [illustrated homework guide](https://externat.foxford.ru/faq/kak-delat-domashnie-zadaniya) links the lesson to its tasks. Its [published example](https://dist-fastdev.ngcdn.ru/directus/eb7070dc-137f-4a24-9142-9bd48fcfb279.png) is a separate visual reference. Keep the lesson selected when the student switches from a task to the notes. The physical quantity, drawing and hint cost belong in the task itself.

## Evidence limits

Public text confirms the navigation and identifies the illustrated examples. No login, image downloads or video playback. Exact screenshot appearance, current authenticated layout, mobile behavior, answer editor, retry rules and submission confirmation remain unverified. Product variants may differ.

## DDPHYS design implications and checks

- **Today** should lead with the next physics action. Show start time before class, Join when available and Resume problem for unfinished work. Keep completed work collapsible. Use actual availability from DDPHYS, independent of Foxford timing.
- **Lesson** should keep the selected topic visible beside the experiment, theory and problems. On narrow screens collapse the topic list. Check that a pending replay never blocks released homework.
- **Problem** should preserve the student's numerical value, unit and working when opening theory or returning from the experiment. Distinguish an automatic result from a derivation awaiting review.
- **Progress** should separate attendance, submitted work and correctness. Make counts tappable and keyboard accessible. Check that Today, lesson homework and the progress row reopen the same attempt, including its feedback.