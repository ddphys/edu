# Inbox behavior

Classic `DD.register('inbox', …)` module for the offline classroom. It uses the shell’s role, visibility, time and record APIs. The only writes are Inbox records via fresh `api.update` reducers. No external delivery, network, account creation, attendance, grade, practice result or XP writes.

## Conversations

- Pupil records use `<studentId>.threads`. A linked parent and teacher use `family:<studentId>.threads`. The teacher sees both channels. The assigned assistant can read and respond within g1 pupil records. A handoff adds a dated message and sets `teacherOnly`. A stale assistant reply fails inside the reducer. g2 and family threads start teacher-only.
- Pupil and parent questions are `open`. Staff replies set `answered`. Follow-ups restore `open`. Closing and reopening retain the full log. The queue prioritizes actionable items, then recent activity.
- A task question, appeal and absence have separate codes. Their active identity includes channel, code, task or lesson and optional paper ID. The reducer checks uniqueness on creation and reopening. General questions may repeat. A duplicate offers to carry the draft into the existing thread. The text survives a cache delay.
- Reviewed attempts use the exact Work paper ID. Assignment-wide links without a paper show the latest review. Missing or ungraded appeal IDs produce an error. Teacher and parent reports use published grades. A parent sees personal progress only with linked consent.
- Unsent drafts are per recipient or conversation in mount memory. They survive remote refresh, selection changes and failed saves. Optional `api.beforeLeave` warns before discarding a draft, changed quiet hours or a pending save. Confirming departure, reloading or switching accounts ends the draft session. Saved threads and preferences persist through the shell.
- Desk links resolve a single visible open thread by `studentId`, `threadId` and boolean `family`. A pupil or parent can also open their answered thread. Replies and drafts include the channel key. Stale or ambiguous links leave the queue unselected. The latest actor distinguishes a teacher reply from an assistant reply or an initial staff message.

## Board and reminders

- The teacher publishes general information for one group in `public.announcements`. Withdrawal requires confirmation. Acknowledgements use `self.seen`. Group filtering is a presentation rule, so never put private information in public posts.
- `self.quiet` stores personal local hours. Default [22:00, 08:00). Equal endpoints are invalid while enabled. No reminder service runs in the background. The mounted reminder pane recomputes at minute boundaries and on peer updates. Disposing cancels the timer, subscription and handlers.
- Upcoming lessons appear within ten minutes. Cancelled or started lessons are excluded. Homework due in 24 hours or overdue stays visible until submitted. A pending or final paper suppresses a reminder. A returned paper takes precedence over automatic success. Without a paper all correct automatic tasks except `tower` count as done. Study reminders count previously reviewed cards due by the local date.
- Telegram-style previews are available on demand, including a parent summary for the current week. The absence action opens an editable local draft. A move requires updating the quoted time, retaining other edits and confirming separately. Unresolved old times in custom wording prompt a manual correction.
- `api.batch` checks `office/public` in the Inbox write transaction. The draft must still match one future lesson with the original ID, title, group and time. Missing, ambiguous, cancelled or stale lessons abort without saving the message or audit row. The draft retains edits and can use the fresh in-scope schedule immediately. Recheck every retry, including an absence draft carried into an existing conversation. Ordinary replies remain possible after cancellation.

## Coverage

PDF pp. 3–4 and 17 inform help, task context and replies. Pages 32–34 and 36 inform queue priority, delegation, announcements, quiet hours and previews. Peer UX, QA, RD, Work, Desk, Office, Family and Study notes informed integration. See `handoff.md` for commands and pending browser checks.
