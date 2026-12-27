# Homework photo review

Run Fastify and PostgreSQL locally for one teacher and invited students. Use loopback,
`GUESTS=false` and synthetic data. No server rental or deployment is needed. The browser-only
site stays unchanged.

## What PR #55 supplies

The [server](README.md) supplies sessions, roles, immutable course revisions and grading.
Invites set `users.group_name`. The [initial schema](migrations/001_init.sql) links photos
to students, courses and tasks. [Migration 002](migrations/002_homework.sql) adds the missing
assignment, submission and review records.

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
| `homework_submissions` | `id`, `assignment_id`, `student_id`, unique `attachment_id uuid` |
| `homework_reviews` | `submission_id` primary key, `teacher_id`, integers `0 ≤ score ≤ max_score` with `max_score > 0`, `comment text`, `marks jsonb` array of numeric `{x,y}` points in [0, 1] |

## API lifecycle

The [routes](src/routes/homework.js) require a signed-in account via the HttpOnly `edu_sid`
cookie because guests also have the student role. Resolve the student's group from the
session. Teacher actions require staff status and assignment ownership. Send `x-edu: 1` on
writes. Use camelCase JSON, string or numeric IDs, attachment UUIDs and non-2xx `{error}` responses.

| Request | Body | Success and scope |
| --- | --- | --- |
| `POST /api/teacher/assignments` | `{courseId,lessonId,groupName,title,dueAt}` | `{id}` after validating the lesson and pinning the published revision. |
| `GET /api/assignments` | — | `{assignments:[{id,title,courseId,lessonId,groupName,dueAt,…}]}` for the student's group or the teacher's own assignments. |
| `POST /api/submissions` | `{assignmentId,attachmentId}` | `{id}` for a student's own photo in the assigned group, course and lesson. |
| `GET /api/submissions` | — | `{submissions:[{id,assignmentId,attachmentId,taskId,xp,review,…}]}` for that student. `review` is `null` while pending, then `{score,maxScore,comment,marks}`. |
| `GET /api/teacher/queue` | — | `{submissions:[{id,assignmentId,attachmentId,taskId,…}]}` pending on the teacher's own assignments only. |
| `GET /api/teacher/submissions/:id/photo` | — | Image bytes by submission ID. |
| `POST /api/teacher/reviews` | `{submissionId,score,maxScore,comment,marks}` | `{ok:true}` once the submission leaves the pending queue. |

- **Publish.** Include an optional `requestId` of up to 80 characters for safe retries.
  Identical retries by one teacher return the same ID. Reusing it for different input returns 409.
- **Upload.** Use the [attachment API](src/routes/student.js) with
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
   files in one transaction, ordered by filename. Verify one `schema_migrations` row each for
   `001_init.sql` and `002_homework.sql`, all three new tables and unchanged prior rows and
   photo bytes. Rerun and verify no changes. Stop on failure and inspect the disposable copy.
3. Run `npm test --prefix server` to exercise the existing API and the new homework tests.
   Check group and owner isolation on both photo paths, deletion, duplicate writes,
   resubmission, unchanged XP and revision changes.
4. For a local walkthrough, start the API with `npm start --prefix server`. Use a synthetic
   class and a lesson with photo uploads enabled.

Before a real pilot, the owner decides hosting, consent, retention and deletion including
backups, late work, review corrections and what happens when a course changes mid-assignment.
