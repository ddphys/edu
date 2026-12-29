# Skills module

The 5×5 map and group table share the illustrative physics order in handoff.md. No exam prediction or official scoring is implied. The teacher sees one visible group at a time. A learner sees only their own row. The shell controls role availability.

## Evidence and plan

- Rebuild from visible api.results() on mount, local action and remote updates. Use the latest answer for review, one success for consolidation and at least two consecutive successes for confidence. A missing attempt has its own state. The detail panel separates lifetime totals from three recent dated attempts. Display an older last error separately when useful.
- For each group column, count pupils whose latest answer is wrong among those who tried. Also show the number without attempts. Select a pupil and topic for evidence and assignment. Arrow keys move focus in the map and table. Enter activates a cell.
- Show teacher exercises, personal practice and up to three suggested topics. Review comes before consolidation. Within each level newer attempts come first. Offer an unattempted topic when useful.
- Write teacher targets in one batch to home:<id> (authority) and <id> (learner copy). The reducer checks duplicate pending assignments against fresh state. Private exercises and learner-selected topics live under private:<id>. Each target contains id, skill, at, lessonId and taskId. No raw answers are persisted. Draft answers stay in memory through remote updates and disappear on navigation.
- A short physics exercise is generated deterministically from its target ID. Wrong attempts get distinct event IDs and a hint. Correct submissions reuse target/<id>/ok. Completion requires that exact event from skills for the right pupil and skill. A separate Study or Exam success can improve the map without closing an assignment.

## Missed lessons

Only explicit absent marks on visible, non-cancelled lessons qualify. Read Office's private copy for the learner and home record for the teacher. Prefer explicit skill metadata, then an exact known topic or demo title. Let the learner select a topic for an unmapped lesson. The teacher can link a group task or select an independent exercise. A teacher's change affects this learner's plan only.

Use the matching Work task ID and latest paper. An unreviewed submission moves to pending. A redo request reopens the reminder. Lesson targets retain the initial officeTaskId to distinguish a teacher's explicit alternative from a later Office link. If homework is linked later, require both a solved exercise and accepted homework for history. Leave attendance and grades intact. Without a task, the learner can ask about the lesson in Inbox. Recording access stays in Office.

## Verification

From modules root run `node --check skills/app.js` and `node --test skills/tests.cjs skills/qa.cjs`. Tests use in-memory API and DOM doubles. See handoff.md for results and browser checks reserved for HQ.
