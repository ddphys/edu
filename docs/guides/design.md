# Design

Edit `:root` at the top of `src/styles.css` to adjust blue, green and red tones for text, backgrounds and lines.

**Catalog, course and lesson pages** use `src/components/Poster.jsx` for a full-width blue header with a large title and counts for problems, solved problems and XP. Lessons show their number in the background. Courses show the cover on the right. Phones show a narrow blue title strip without topics, counts or cover. The course description and teacher sit below on white. Flat panels on a white sheet use `:root:is([data-page='catalog'], …)` below the general palette and `--poster` for the header. Print sheets, the editor and EGE form retain the general palette.

**Homework** starts with a cover in `src/components/Lesson.jsx` matching the lesson header. It lists all problem numbers and titles, numbered continuously across groups, with a summary such as 6 problems · up to 75 XP, green progress bar, print link and prominent start button. Starting fades the problems in where the cover was. Only a completely offscreen target triggers a small smooth scroll. Selecting a listed problem opens it directly.

On return the cover shows ✓, ✗ or pending. Continue opens the first unsolved problem with earlier solved ones collapsed. Once all have answers, the button offers solutions. `src/components/hwStarted.js` records starting in `localStorage` under `edu-hw-started:<course>/<lesson>`. Resetting course progress clears these flags. Without storage, only recorded answers count as a start. Editor preview never persists the flag. Restart restores the cover.

**Navigation** appears only while homework is onscreen. From 1240px a sticky left column lists number, title and status, with a vertical green progress bar. Solved rows turn green with checks. The current row has an outline. The column uses the left margin, taking a few dozen pixels from the feed around 1280px.

Narrow screens and editor preview pin a segmented strip below the site header. Each segment represents one problem. Green means solved, red means incorrect and the current segment stands out. Tap the caption (e.g. problem 3 of 6 · 2 solved) for a bottom sheet. Up to 10 problems, tap individual segments directly. Above `SEG_TAP_MAX` in `Lesson.jsx`, tapping anywhere on the strip opens the sheet because segments are too narrow. Selecting a problem scrolls to it and expands a collapsed row. Group members appear in order on one titled card without tabs.

**Progress** bars (`src/components/Progress.jsx`) appear in the lesson header (thin lower edge on phones), homework cover, column and sheet. Correct answers smoothly extend the bars and briefly highlight the solved row. Set `--progress` and `--progress-poster` (blue header) in `src/styles.css`. Animations use opacity and transforms without reflow and respect disabled motion.

**Return to lessons** via a prominent touch-friendly header link or a button below adjacent lessons at the foot of the page.

**Completion** appears below the last problem once all have answers. All correct gives a large green congratulation, with special praise for no errors or hints. The lesson header turns green with a check. The final correct answer triggers `src/components/Confetti.jsx` unless motion is disabled. The lesson row and fully solved course header also turn green (`--poster-done`). Partial success gets a cheerful light blue panel and less confetti. Zero credited problems gets a plain completion message without confetti.

**XP** opens a scoring overlay from the header total. Problem value and penalties for errors and hints come from course settings. Toggle again, press Esc or click outside to close.

**Headings** use free OFL-licensed Unbounded, installed with dependencies and bundled locally. Change its import in `src/main.jsx` and `--display` in `src/styles.css`.

**Link previews and icons** use `og:*` metadata in `index.html` for a ddphys physics courses title, description and blue 1200×630 `public/og-image.png`. Telegram, WhatsApp and VK ignore URL fragments after `#`, so lessons share the site preview. Replace absolute `og:url` and `og:image` addresses (`https://ddphys.vercel.app/…`) when moving to ddphys.ru. Messaging apps cache previews for a long time. Send the link to @WebpageBot to refresh Telegram. Browser tabs use `public/favicon.png` and iPhone Home uses `public/apple-touch-icon.png`.

**Theme** follows the device by default. The sun or moon in the site and editor headers saves a manual choice in the browser, shared with the EGE form. Find `:root[data-theme='dark']` below the light palette. Diagrams keep a white background so dark lines on transparent images remain visible.
