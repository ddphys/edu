// Use this API for content, progress and grading. local.js uses localStorage and grades answers in
// the browser. To switch to a server, replace the implementation here with one exposing the same
// methods. Components stay unchanged.
//
// The methods below are asynchronous unless marked otherwise.
//
// getContent() → { site, courses, failed? } excludes answers and solutions. failed lists
// unavailable course IDs. Other courses remain accessible. Retry failures on the next call.
// getViewer() → { features: { attachSolution } } lists student features, eventually by plan.
// getProgress() → { version, courses: { [courseId]: { tasks: { [id]: state }, quiz } } }
// getSettings() → { hideXp: boolean } defaults to hideXp: false.
// saveSettings(patch) → updated settings.
//
// getRevealed(courseId, taskIds) → { [taskId]: revealed } where revealed = { hints, solution,
// answer }. Show requested hints and, after completion, the solution and correct answer.
//
//   takeHint(courseId, taskId, meta?)             → { kind: 'hint' | 'noop', state, revealed }
//   submitAnswer(courseId, taskId, input, meta?)  → { kind, state, revealed, message?, note?, xpLost? }
// kind: 'correct' | 'wrong' | 'invalid' (unparseable input, no XP penalty) | 'locked' | 'noop'
//   skipTask(courseId, taskId, meta?)             → { kind: 'skipped' | 'noop', state, revealed }
// meta = { ms } tracks time on screen since the previous action. Log it with the answer without
// affecting grading.
// getAttempts() → { version, events } (see attempts.js).
// logAttempt({ course, task, kind, input?, ms? }) logs events outside courses. The friction
// trainer uses course 'trainer-friction' and the situation number as task.
//
//   answerQuiz(courseId, lessonId, index, choice, { retry }) → { saved, correct, explain }
//   skipQuizRetry(courseId, lessonId, index)                 → { saved }
// resetProgress(courseId?) → progress after reset
//
// imageUrl(courseId, name) → course image URL (synchronous)
//
// listAttachments(courseId, taskId) → [{ id, name, url, size }] for solution photos.
// addAttachment(courseId, taskId, file) → updated list.
// removeAttachment(courseId, taskId, id) → updated list.
import { httpSource } from '../content/load.js'
import { idbFiles } from './files.js'
import { createLocalApi } from './local.js'
import { browserKv } from './progress.js'
import { createRemoteApi } from './remote.js'

// A build with VITE_BACKEND=server (for an own server, see server/README.md) uses the network
// implementation (remote.js). Without the variable everything runs in the browser.
export const api =
  import.meta.env?.VITE_BACKEND === 'server'
    ? createRemoteApi()
    : createLocalApi({ source: httpSource, kv: browserKv, files: idbFiles() })
