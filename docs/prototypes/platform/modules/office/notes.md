# Office implementation

Reference pages 2–4, 25–26 and 33. The shell owns identity, consent, sample data, storage and navigation. The module does not create accounts or make network requests. Teacher and pupil have shell routes. Parent and assistant views support direct mounts with the linked pupil and g1 respectively.

## Records and limits

- Teacher edits the public 14-day schedule. Moving or cancelling a lesson keeps its ID. Identical start times conflict across lessons and consultations. Dates are local minutes. The previous time remains visible after a move. Recording fields accept credential-free HTTPS URLs. They show selectable text, never load media and must contain only fictional public data.
- A platform pupil keeps the shell group. Local names, archive state, added groups, imported pupils and local attendance live in staff. Only added pupils can move between groups. Added pupils have no platform account. Archiving revokes the current invitation. Codes for local entries stay in staff. Platform codes live in private:<id>.invite. A teacher can simulate redemption, or the intended platform pupil can enter their own code once. This is a local demonstration.
- Attendance writes check the fresh lesson, roster and earlier mark in one batch. home:<id>.attendance is authoritative. private:<id>.attendance is the pupil display copy. Teacher guards can initialize staff to {}. A cancelled lesson preserves earlier history and stops appearing in catch-up.
- Lesson skill (integer 1–25) and taskId are optional. Study opens the bound skill. Work receives the selected pupil and a task only if its group matches. A matching submission hides the reminder until review.redo is true. With no match the pupil can choose materials or a task. Inbox receives lessonId only for an upcoming absence. Sending a notice does not change attendance.
- A pupil requests a future slot once. The teacher confirms one candidate. The batch checks public availability, local time, active status and the actual request. It commits public booked, staff.bookings, confirmed IDs on the pupil and home records, and closedSlots IDs on other fixed pupil records. The other records receive no winner identity. A late request checks its fresh pupil record even if the public projection is stale. The authoritative records remain teacher-only. A larger deployment would benefit from a dedicated transactional claim operation.
- Draft form nodes survive local renders and updates from another tab. Disposal clears drafts. Changes to the same lesson, pupil, group or attendance mark require review before overwriting. The module calls no result or XP methods.

## CSV

Preview a UTF-8 file or pasted text, then confirm. Use «Имя;Группа» with semicolon or comma delimiters, doubled quotes and one data row per line. Limit each import to 500 rows and 100000 UTF-8 bytes. Each cell has up to 100 characters. Use distinct names for namesakes in the same group. Case, NFC and repeated spaces are normalized for duplicate checks, including archived pupils. Invalid input cancels the whole import.

Export includes only active fictional names and group names. Each part is independently importable and carries its own header. Spreadsheet formula prefixes receive a leading apostrophe, retained on reimport. No codes, private fields, attendance, bookings or platform IDs are exported.
