# Homework photo review

Run Fastify and PostgreSQL locally for one teacher and invited students. Use loopback,
`GUESTS=false` and synthetic data. No server rental or deployment is needed. The browser-only
site stays unchanged.

## Connected classroom

The [Russian classroom](classroom/index.html) uses PostgreSQL and real sessions. Its own launcher
binds to 127.0.0.1 with guest access off. It imports only the existing demo in an isolated
catalog and refuses a populated database without its local marker. Use a **new dedicated**
database on a local PostgreSQL instance. The regular server entry point stays unchanged.

1. Install the locked dependencies with `npm ci` and `npm ci --prefix server` from the root.
   Use Node 22 or later. Run `npm run classroom:build --prefix server`.
2. Set `DATABASE_URL` in the environment to the local classroom database using the numeric
   address 127.0.0.1. Use an account allowed to migrate its schema. Run `npm run classroom --prefix server`.
3. Open [the local classroom](http://127.0.0.1:4317/) on a trusted single-user computer.
   The first person with local access can create the teacher while the database is empty.
   Create an invitation under **Группы**. Open the link in a separate, private browser
   profile on that computer. Register a fictional student. Two tabs in one profile share a cookie.
4. Publish a homework selection in **Новое задание**. Attach notes or a recording link from
   **Группы** later. Refresh the student's home, submit a solution and an image, and mark the
   photo under **Проверка**. Return to the student's home, refresh and inspect the feedback.
   A new photo after review keeps the earlier feedback. A score is final in this trial.
5. For repeatable checks, set `TEST_DATABASE_URL` to a separate local administrative test
   connection that can create databases. Install Playwright and Chromium as in CI or set
   `CHROME_BIN` to desktop Chrome. Run `npm test --prefix server`, then
   `npm run classroom:test --prefix server`. The [browser test](test/classroom.check.mjs)
   creates temporary databases for 1440 and 390 CSS pixels in light and dark themes.
   Set `CLASSROOM_EVIDENCE` outside the repository for synthetic screenshots only.
6. Run `npm run classroom:access --prefix server`, `npm run classroom:recovery --prefix server`
   and `npm run classroom:loss --prefix server` serially on a separate test cluster.
   See [verification](VERIFICATION.md) and the [Windows recovery procedure](windows/README.md).

The connected client supports the two demo lessons. Assignment selection, hints, marking,
corrections, progress, XP and ranking use server data. Design and theme are local preferences.
The [classroom launcher](src/classroom.js) includes first-run setup, a rank without other students'
names and read-only practice. The schedule, video hosting, calls and new problem authoring are
outside this local classroom. There is no production deployment or remote phone access.

On the student home and each assignment cover, ten workflows use the same graded tasks.
Choose **Открыть занятия и домашние задания** for the lesson list, materials and task status.
A short exercise about vectors leaves grading unchanged. The written work link opens the
photo or feedback independently of automatic grading.

The installed Windows classroom supports [automatic second-disk copies](windows/README.md).
Teachers can see the latest check in **Группы**. See the [loss drill](VERIFICATION.md).
The expedition route, booklet, optical dial, sketch pad, motion timeline, climbing route,
evidence notes, time planner and radio log
are session tools. Reloading clears these drafts. Saved answers, hints, errors, review
history and XP stay in PostgreSQL. The teacher can generate a **disabled example** for
a fictional family. Only a group label, preset activity and amount appear in the URL
fragment. Anyone with the URL can read or edit it. The preview has no API calls, provider,
card entry, order, access check or payment status. Use synthetic values only.

## What PR #55 supplies

The [server](README.md) supplies sessions, roles, immutable course revisions and grading.
Invites set `users.group_name`. The [initial schema](migrations/001_init.sql) links photos
to students, courses and tasks. [Migration 002](migrations/002_homework.sql) adds the missing
assignment, submission and review records. [Migration 003](migrations/003_assigned.sql)
adds ordered problem selections and lesson materials. [Migration 004](migrations/004_materials.sql)
retains original materials for retryable publications after editing.
[Migration 005](migrations/005_submission_requests.sql) adds a student-scoped retry ID to photo submissions.

## Data model

```text
users (teacher)       1 ── * homework_assignments * ── 1 content_revisions
homework_assignments  1 ── * homework_submissions * ── 1 users (student)
attachments           1 ── 0..1 homework_submissions
homework_submissions  1 ── 0..1 homework_reviews * ── 1 users (teacher)
```

All three tables have `created_at timestamptz`. User, revision, assignment and submission
IDs are `bigint`. Assignments and submissions use identity primary keys.

| Table | Other columns and constraints |
| --- | --- |
| `homework_assignments` | `id`, `teacher_id`, `revision_id`, text fields `group_name`, `course_id`, `lesson_id`, `title`, nullable `due_at timestamptz` |
| `homework_submissions` | `id`, `assignment_id`, `student_id`, unique `attachment_id uuid`, optional `request_id uuid` unique per student |
| `homework_reviews` | `submission_id` primary key, `teacher_id`, integers `0 ≤ score ≤ max_score` with `max_score > 0`, `comment text`, `marks jsonb` array of numeric `{x,y}` points in [0, 1] |

## API lifecycle

The [routes](src/routes/homework.js) require a signed-in account via the HttpOnly `edu_sid`
cookie because guests also have the student role. Resolve the student's group from the
session. Teacher actions require staff status and assignment ownership. Send `x-edu: 1` on
writes. Use camelCase JSON, string or numeric IDs, attachment UUIDs and non-2xx `{error}` responses.

| Request | Body | Success and scope |
| --- | --- | --- |
| `POST /api/teacher/assignments` | `{courseId,lessonId,groupName,title,dueAt,taskIds?,notes?,recording?,requestId?}` | `{id}` after validating the lesson and pinning the published revision. |
| `GET /api/assignments` | — | `{assignments:[{id,title,courseId,lessonId,groupName,dueAt,…}]}` for the student's group or the teacher's own assignments. |
| `GET /api/assignments/:id/lesson` | — | `{course}` public course data for the pinned revision, filtered by owner or group. The client selects `lessonId` and `taskIds`. |
| `PUT /api/teacher/assignments/:id/materials` | `{notes,recording}` | Owner only. Supply both values. Empty strings clear either field. |
| `GET /api/teacher/submissions` | — | All owned submissions with feedback, newest first. |
| `POST /api/attachments?course=…&task=…&assignmentId=…&submit=1&requestId=…` | Image bytes | `{id}` for the queued submission. The classroom sends both writes in one transaction. |
| `POST /api/submissions` | `{assignmentId,attachmentId}` | `{id}` for a student's own photo in the assigned group, course and lesson. |
| `GET /api/submissions` | — | `{submissions:[{id,assignmentId,attachmentId,taskId,xp,review,…}]}` for that student. `review` is `null` while pending, then `{score,maxScore,comment,marks}`. |
| `GET /api/teacher/queue` | — | `{submissions:[{id,assignmentId,attachmentId,taskId,…}]}` pending on the teacher's own assignments only. |
| `GET /api/teacher/submissions/:id/photo` | — | Image bytes by submission ID. |
| `POST /api/teacher/reviews` | `{submissionId,score,maxScore,comment,marks}` | `{ok:true}` once the submission leaves the pending queue. |

- **Select problems.** Omit `taskIds` or set it to `null` for a whole lesson. Otherwise specify
  one or more unique task IDs in order. Notes allow 20,000 characters. Use an HTTPS YouTube,
  VK or Rutube recording URL of up to 2,048 characters. Client and API share the [validator](shared/recording.js).
  Send `assignmentId` to `/api/revealed` and `/api/task/:action` to enforce the selected tasks
  and grade against the pinned revision. The existing progress identity is student, course and
  task. Reusing an ID shares progress even if a course revision changed.
- **Concurrent grading.** The connected client sends `expected: {hintsUsed, errors}` with
  each assigned task action. The server compares those counters inside the grading transaction.
  On a mismatch it returns the current task state and revealed material with `kind: "noop"`
  and `outdated: true`. Nothing is charged or logged for that click. Read the updated view
  before choosing another action. The counters are optional for older clients, which still need
  to reuse the same request ID for a retry. A request ID with changed counters is a conflict.
- **Publish.** Include an optional `requestId` of up to 80 characters for safe retries.
  Identical retries by one teacher return the same ID. Reusing it for different input returns 409.
- **Send from the classroom.** Generate one request UUID per chosen file. Retry the same
  assignment, task, bytes and UUID after a lost reply. The server checks current access,
  locks the student row and returns the original submission ID even after review. Reusing
  that UUID with a different valid payload returns 409. If the queue write fails, the photo
  rolls back. The browser keeps unsent files in memory only. Refresh to check the queue
  before choosing the file again after a disconnect.
- **Separate uploads for existing clients.** Use the [attachment API](src/routes/student.js) with
  `POST /api/attachments?course=…&task=…&assignmentId=…` and select the UUID from the returned list.
  The optional assignment ID checks the student's group and the pinned lesson, even after a
  course update. Omitting it checks the current task. Five outstanding photos per student,
  course and task are allowed, up to 3 MiB each. Reviewed photos stay in the history.
- **Submit.** Each UUID is single-use. Only one submission per student and assignment may
  await review. After review, a fresh photo creates another submission and preserves prior feedback.
  The optional `dueAt` records a deadline without blocking late work.
- **Review.** Send up to 100 marks and a comment of up to 2,000 characters. Read `taskId`
  from the attachment and current `xp` from `task_state` by student, course and task.
  Missing progress, including after a reset, displays as zero. Reviews never change XP.

## Ownership in the connected classroom

[Migration 006](migrations/006_classroom_groups.sql) maps a named group to one owner.
The first student invitation claims a new name in the same transaction. A second teacher
cannot reuse it. Invitations, rosters, reports, student records and assignment creation
respect that ownership. Existing assignments keep their author. A student alone can
read an unsubmitted upload in this mode. Only an administrator may reset a student
password or delete an account. There is no administrative transfer interface.

The local launcher maps unowned named groups during an upgrade with exactly one teacher.
It refuses ambiguous ownership. Resolve it offline before retrying. Regular server
startup keeps the existing #55 staff permissions. The access boundary must be
reviewed separately before enabling either mode on a network.

## Privacy and deletion

Keep credentials, student data, photos and private answer keys out of Git and logs.
Never return keys in homework responses. Before submission, PR #55 allows the uploader and
staff to read a photo by UUID. After submission, restrict `GET /api/attachments/:id` to the
uploader and assignment owner. Direct deletion then returns 409 for the uploader. Deleting
a student cascades to photos, submissions and reviews. Removing a teacher with linked work
returns 409. Decide who will retain those records before adding transfer or deletion.

## Local rollout and verification

1. Use Node.js 22+ with root and server dependencies. Point `DATABASE_URL` and `TEST_DATABASE_URL`
   at isolated local databases. The test role needs permission to create databases.
2. From the repository root, run `node server/src/cli.js migrate` on an empty database and
   separately on a populated synthetic PR #55 database. The [runner](src/db.js) applies pending
   files in one transaction, ordered by filename. Verify one `schema_migrations` row per file
   from `001_init.sql` through `006_classroom_groups.sql`, all added tables and unchanged prior rows and
   photo bytes. Rerun and verify no changes. Stop on failure and inspect the disposable copy.
3. Run `npm test --prefix server` to exercise the existing API and the new homework tests.
   Check group and owner isolation on both photo paths, deletion, duplicate writes,
   resubmission, unchanged XP and revision changes.
4. For a local walkthrough, start the API with `npm start --prefix server`. Use a synthetic
   class and a lesson with photo uploads enabled.

Before a real pilot, the owner decides hosting, consent, retention and deletion including
backups, late work, review corrections and what happens when a course changes mid-assignment.
