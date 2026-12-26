# Physics EGE scoring form migration handoff

The standalone HTML module belongs in a physics tutoring platform for EGE groups of up to 5–6 students. Preserve logic, appearance and decisions while replacing local storage with the site database.

| Package file | Purpose |
| --- | --- |
| `README-blank-ege.md` | This handoff |
| `blank-ege.html` | Working single-file reference. Double-click to open in Chrome without building. |
| `ege-data-sample.json` | Sample in the current format |

The teacher, Danil Denisovich, grades mock exams, shows results and sends a results card.

## 1. Workflow

1. Select student and exam. Tap the raw score for each of 26 problems.
2. Immediately show raw score out of 45, scaled score out of 100 on the official scale, progress toward threshold 36 and personal goal, and topic scores.
3. Show exam history as a scaled score chart and list.
4. List students and goals.
5. Generate a 1080×1520 PNG card for the student.

## 2. Physics EGE 2026

Source — FIPI 2026 methodological guidelines.

### Maximum scores

```
Problem  1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 | 21 22 23 24 25 26
Maximum  1 1 1 1 2 2 1 1 2 2  1  1  1  2  2  1  2  2  1  1  |  3  2  2  3  3  4
```

Part 1 covers 1–20 (28 points). Part 2 covers 21–26 (17 points). Total 45.

### Conversion indexed by raw score 0..45

```
[0,5,9,14,18,23,27,32,36,39,41,43,44,46,48,49,51,53,54,56,58,59,61,62,64,65,67,68,70,71,73,74,76,77,79,80,82,84,86,88,90,92,94,96,98,100]
```

Minimum 36 scaled (8 raw). The teacher supplied this scale. Keep it configurable because it can change annually.

### Teacher-approved topics and colors

Do not change these. Verify maxima total 45 on migration.

| Topic | Problems | Max | Light / dark |
| --- | --- | --- | --- |
| Mechanics | 1–6, 22, 26 | 14 | Blue `#3B82F6` / `#6EA8FF` |
| Molecular kinetic theory and thermodynamics (one topic) | 7–10, 23, 24 | 11 | Green `#2FAE62` / `#5FD08A` |
| Electrodynamics including optics | 11–15, 21, 25 | 13 | Yellow `#EAB308` / `#F2C94C` |
| Quantum physics | 16–17 | 3 | Red `#E5483B` / `#F27B72` |
| Scientific methods | 19–20 | 2 | Gray `#A3A9B5` / `#9AA3B2` |
| Cross-topic | 18 | 2 | Black `#16181D` / light `#ECEEF2` |

Number hover hints cover oscillations and optics in electrodynamics (13), all sections (18), qualitative electrodynamics (21), mechanics calculation (22), molecular theory and thermodynamics calculation (23) and advanced problem (24), geometrical optics (25) and mechanics with justification (26).

## 3. Data model

Two entities share one JSON file. See `ege-data-sample.json`.

| Student field | Type | Meaning |
| --- | --- | --- |
| id | string | Identifier |
| name | string | Up to 60 characters |
| goal | int | Scaled target 36..100, default 80 |
| createdAt | int (ms) | Creation time |

| Exam field | Type | Meaning |
| --- | --- | --- |
| id | string | Identifier |
| studentId | string | Student reference |
| title | string | Up to 60 characters, e.g. Mock exam 3 |
| date | `YYYY-MM-DD` | Exam date |
| createdAt | int (ms) | Creation time, secondary sort after date |
| scores | object | `{"<problem number>": score}` |

Missing keys mean ungraded. `0..max` is awarded credit. `-1` means unattempted, graded at zero and displayed as “н/р” on the card.

Local-only `_t` (last record edit in ms) and `deleted` (`{"exams/<id>": deletion time}`) support lossless merges. Use `updated_at` and soft deletion in the database.

### Calculations in `calc` in `blank-ege.html`

- Sum scores excluding `-1` for raw. Scale via `CONV[raw]`.
- Split by parts (1–20, 21–26). Report earned, lost and maximum by topic.
- Sum maximum minus score over graded problems only. Unattempted loses the full maximum.
- For threshold or goal, subtract current raw from the smallest p with `CONV[p] >= target`.

Control case `ex_2` in `ege-data-sample.json` gives 14 raw and 48 scaled. Mechanics 5/14, molecular theory 5/11, electrodynamics 2/13, quantum 0/3, methods 0/2, cross-topic 2/2.

## 4. Screens

Top navigation includes grading, history and students, with student selection on the right.

**Grading**

- Select or add a mock exam. Default to Mock exam N and today's date.
- Follow the topic legend with parts 1 and 2, each in two columns on wide screens.
- Each row has a left topic stripe, number and buttons `–` (unattempted), `0`, `1` … `max`. Tap to set, repeat to clear.
- Full credit is green, partial yellow, zero red, unattempted gray struck through and ungraded uncolored. Keep status colors distinct from topic colors.
- Right summary shows large scaled score, N of 45 raw, progress, threshold 36 passed or gap, goal gap, losses, unattempted count and topic bars. Show a gridless conversion curve highlighting the completed portion, dashed threshold and goal and point 14 → 48.
- On phones put problems first below a sticky miniature 14/45 → 48 bar.

**History** plots scaled exam scores with dashed threshold and goal. Click a point to open the exam. List date, title, raw and scaled underneath. Expand a row to edit title/date, open or delete. Require a second press to confirm deletion.

**Students** lists name, goal, exam count and latest scaled score. Allow adding and editing. Confirm deletion including exams. The local version includes the data panel.

**Student PNG** uses canvas and Onest. Include name, exam, date, large scaled score, raw, parts 1/2, 26 cells with topic marker above and `x/max`, “н/р” or dot if ungraded, topic breakdown and conversion chart.

## 5. Approved design

- Keep it light, modern and compact. The teacher rejected the heavy first version with serifs, chart grid and everything on one screen.
- Use sans-serif **Onest** (Google Fonts). Avoid monospace.
- Use `#F5F6F8` background, white cards with 14px corners and thin borders, and `#3A5BD9` accent. Support dark mode.
- Avoid chart grids and extra axes. Keep section 2 topic colors fixed.
- Keep UI copy short and in Russian without em dashes.

## 6. Storage migration

Standalone `blank-ege.html` uses Chrome/Edge File System Access API to write `ege-data-sample.json` after every score with 350 ms delay and immediate flush on tab close. Keep a localStorage copy. Download and upload backups. Merge by record edit time without resurrecting deletions. A separate `<script>` shim implements `db` (`collection(name).onSnapshot`, `doc("students/<id>").set / delete`) independently of logic.

Platform recommendations follow.

1. Use `students` and `exams` with JSONB scores or separate `exam_scores(exam_id, task_no, value)` in `-1..4`. Include `teacher_id`, `updated_at` and soft deletion.
2. Teachers see and edit their own students. Future students see only their own exams and card, read-only.
3. Import current `ege-data-sample.json` records (section 3) into the database.
4. Save immediately on tap with optimistic updates and saved/saving/failed status.
5. Configure conversion, threshold and topics in settings or a table.
6. Keep canvas generation client-side. See reference `drawCard`.

## 7. Prevent known regressions

- Merge by modification time when connecting a file. Preserve earlier input.
- Never restore deleted records from an old copy.
- Validate before writing. Never overwrite unrelated or corrupt JSON.
- Keep concurrent tabs from overwriting each other.
- Save the final score before tab close.
- Preserve input focus across list renders while typing an exam title.

## 8. Discussed ideas still pending

- Group and student overview with average score and weak topics.
- Keyboard digits to score and advance.
- Compare each problem with the previous exam.
- Student-facing comments per problem on the card.
- Daily automatic backup.
- Student account with personal history and cards.
