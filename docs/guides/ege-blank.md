# EGE scoring form

Open `https://ddphys.vercel.app/#/ege` on desktop Chrome or Edge for automatic file writes.

- **Grading** (`#/ege`). Select a mock exam and tap a score for each of 26 problems. Tap again to clear. “–” means unattempted. The right panel shows scaled score, threshold, goal, losses, topic scores, conversion chart and a student card button (1080×1520 PNG).
- **History** (`#/ege/history`). View the scaled score chart and mock exams. Edit names and dates.
- **Students** (`#/ege/students`). Manage students and goals. The data panel sits below.

## Storage

Without a server, only the teacher's browser and connected file hold records. Students and site visitors cannot see them. Each score immediately updates `localStorage` key `ege-blank-data-v1` and rewrites `ege-данные.json` if connected. Create or open the file in the data panel. The browser remembers it but may require reconnecting after restart.

**Migration** from standalone `blank-ege.html` or another computer uses Open data file with the previous `ege-данные.json`. Records merge. Download and upload copies for backups or transfers without connecting a file, including on phones.

Merging takes the latest edit per score. Different problems graded in two tabs or on two computers sharing a file both survive. Older copies cannot resurrect deletions. Conflicting scores for the same problem appear above the form with both values. Keep the current value or take the other.

Saved beside the title confirms the write to the connected file or otherwise to the browser. If storage is full or blocked, look for the failure status and retry button. Download a copy before closing.

## Exam settings

`src/ege/config.js` defines conversion, threshold, maximum scores, topics and colors. If FIPI changes conversion, edit only the scale. `tests/ege.test.js` checks full problem coverage, topic totals against the maximum and 14 raw → 48 scaled.

## Development

| Path | Responsibility |
| --- | --- |
| `src/ege/config.js` | Exam structure and scale. |
| `src/ege/calc.js` | Pure calculations for raw and scaled scores, parts, topics and points to threshold. |
| `src/ege/data.js` | File format and pure merge logic. |
| `src/ege/store.js` | Browser and file storage. |
| `src/ege/card.js` | Canvas results card. |
| `src/ege/Ege.jsx` and `*View.jsx` | Page and three screens. `ege.css` defines colors and `e-` styles. |

For server migration, implement `subscribe`, `getSnapshot`, `put(kind, record)` and `remove(kind, id)` with optimistic updates and saved, saving or failed states in `getSnapshot().status`. Substitute in `getStore()` in `src/ege/Ege.jsx`. The data panel appears only for stores with `file`, which the server version will omit. Import existing `ege-данные.json` records using the format at the start of `src/ege/data.js`. See [original module notes](../archive/README-blank-ege.md) for the scale, topics, decisions, errors and ideas.
