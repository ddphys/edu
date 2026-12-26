# Specification for starting homework, navigating problems and returning to lessons

In `ddphys/edu` see `src/components/Lesson.jsx`, `src/components/Task.jsx`, `src/components/Poster.jsx` and `src/styles.css`. Run `npm ci && npm run dev` and open the first lesson at `#/course/demo` (6 problems including a group).

## Original issues

1. The first input immediately follows the video. Students need a distinct moment to start homework.
2. The page feels empty. Students have to scroll to the bottom to see the workload. Provide a clickable problem list like Foxford's.
3. A small link in the blue header is the only way back to lessons. Add a bottom control too.

## 1. Homework cover and start button

Before starting, replace problems at `#homework` with a cover showing the homework heading, workload and maximum XP (e.g. 6 problems · up to 75 XP), each number and title in continuous order including groups, a large start button and the existing print link.

Starting removes the cover, reveals the problems and scrolls smoothly to the first.

- On return, show the cover even if any problem is no longer `pending` or the student previously pressed Start for this lesson. Show ✓, ✗ or pending. Continue from problem N opens the list and scrolls to the first unsolved problem N.
- Once all have answers, offer View solutions and keep the existing result banner.

Remember Start in `localStorage` by course and lesson. Wrap every access in try/catch. If unavailable, keep the page working and count homework as started only once answers exist.

Make the button prominent, clearly worded and full width on phones. Use the site's poster headers and Unbounded headings. Avoid a gray card. Support light and dark themes.

In editor preview (`links = false`), show the cover and allow starting without writing to `localStorage`. Restart must restore the cover.

## 2. Navigation during homework

### Desktop

Keep a vertical feed. Put sticky contents in the left margin while homework is visible.

- Show number, short title and status by color/icon (correct, incorrect, uncredited or pending).
- Highlight the onscreen problem via IntersectionObserver.
- Click to scroll smoothly. Select its group tab if needed and expand any previously solved collapsed row.
- Replace `hw-head__stat` with a summary at the foot of the contents (X of N solved · Y XP).

Keep the centered feed close to its current ~870px. Choose a breakpoint that avoids crowding. Use the phone layout below it.

### Phone

Replace the column with a slim sticky strip below the header while homework is visible. Show numbered circles 1 2 3 … N using group tab statuses (`.step--green/red/gray`). Highlight the current problem. Tap to navigate with the same group and expansion rules. For long sets scroll horizontally and keep the current circle visible. Account for both header and strip in `scroll-margin-top` so problem starts remain visible.

## 3. Return to lessons

- Make the all-lessons link a prominent button or badge on desktop and in the compressed phone header. Check tap size.
- Add a clear lessons button linking to `href.course(course.id)` below previous/next navigation or between the two in `.lesson-nav`. Avoid horizontal scrolling on phones.
- Keep both links out of editor preview (`links = false`).

## Acceptance

- Pass `npm test` and `npm run e2e` where available. Update any walkthrough assuming immediate problem visibility.
- Capture `demo` at widths 1440 and 390 in both themes. Show the initial and resume covers, problems with contents or strip, and bottom lessons button.
- Preserve lessons without problems. Show neither cover nor list.
- Briefly describe the behavior in the README lesson section.

Work on your own branch and open a PR into `main`.
