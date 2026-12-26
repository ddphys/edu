# Edit a course

The prototype saves drafts in your browser. To publish, edit the course, export a ZIP and upload its contents through GitHub. Allow a minute or two for the automatic update.

## 1. Editor

On a desktop or laptop open `https://ddphys.vercel.app/#/admin`. The first visit copies published content into a local draft. Each edit saves automatically and survives reloads. To move the draft to another browser or computer, export it and use the archive import button there.

- **Left** contains course selection, settings, images and lessons. Drag lessons or use arrows to reorder them. Use + Lesson to add one. At the bottom, edit the site title and course order, add a course or reset the draft.
- **Center** contains the current edit.
- **Right** previews the student's phone view. Try problems to check answer acceptance. Preview progress never persists. Restart clears it. On smaller screens use the top preview button.

**Course settings** include name, description, catalog and header cover, teacher, values by difficulty, error and hint penalties and a cooldown to deter guessing.

**Lessons** contain a title, topics (one per line), video, in-video questions and homework.

**Video** accepts YouTube, Rutube, Kinescope or direct mp4/webm URLs. Check the detected provider or warning below the field. Mark shorts as vertical. Keep videos outside GitHub, which rejects files over 100 MB.

**Problems** can be numeric or multiple choice. Add a group for several short numbered problems. Drag a problem by its header, including into or out of groups, move with arrows, copy or delete. Click its header to expand.

**Issues** appear under fields as you edit. Open the list at the top and select a row to jump to its field. Red errors block export because they break the build. Review yellow warnings even though export is allowed.

## Statements, hints and solutions

- Use LaTeX `$...$` inline and `$$...$$` on a separate line.
- Use `**text**` for bold. Blank lines start paragraphs. Single line breaks stay intact.
- Insert images with `![Caption](filename.png)`, omit the caption with `![](filename.png)` or specify pixel width with `![Caption](filename.png|320)`.

Paste a copied image or screenshot with Ctrl+V at the cursor, drop a file on the text field or use the image button below it to choose an upload or local file. Preview the rendered text to see the student view. Pasting outside text fields adds the image to course images only.

## Images

Use images in statements, hints, solutions, choices and video questions. The images panel shows dimensions, file size and usage count. Replace or delete images there, drag files in or paste from the clipboard.

- Filenames are transliterated automatically (e.g. `shema-opyta.png`). Pasted images use the problem ID, e.g. `l2t3.png`.
- Photos and screenshots over 300 KB or over 1600 pixels on the longer side are resized and compressed. The archive keeps originals under `originals` for repository storage outside the site. Choose the uncompressed option to restore the original on the site.
- The editor warns if the compressed file still exceeds 300 KB.
- SVG and GIF bypass compression. SVG requires `width` and `height` or `viewBox`.
- Use PNG, JPEG, WebP, GIF or SVG. Convert iPhone HEIC photos to JPEG.

## Problem types

**Number** accepts a numeric answer with optional tolerance. Enable multiple labeled fields to require every field correct.

**Choice** accepts one option or, with multiple correct options enabled, the exact set. Choices support formulas and images.

**Solution photos** can accompany a normal answer on any enabled problem. Students can photograph notebook work, choose a file, drag it in or paste with Ctrl+V. Until a server exists, photos stay in the student's browser. They have no XP effect. Enter grading criteria alongside for future teacher or AI review. Students cannot see them in the interface.

Every problem has a title, statement, difficulty (1–5), hints and solution. Omit hints to hide the hint button and omit the solution to skip it after submission. Advanced options at the bottom contain `id` and exact XP value.

## Protect IDs

Progress uses problem `id`. Use Latin letters, digits, hyphens and underscores.

- Changing a published problem ID resets its student progress and XP. The editor warns and offers to restore the previous ID.
- Reusing another problem's ID inherits its progress. The editor assigns unused IDs automatically.
- Changing a lesson ID breaks old links. Changing a course ID changes its directory and resets the whole course's progress.

## 2. Export

The top export button downloads `edu-content-<date>.zip` or lists errors to fix. It includes `public/content/` for course data and published images and, if compression occurred, `originals/` for uncompressed files. The ZIP also backs up the draft. Import it in the editor on any computer.

## 3. Upload through GitHub

1. Extract `public` and, if present, `originals`.
2. Open `https://github.com/ddphys/edu` at the root on `main`. Look for `public`, `src` and `README.md`.
3. Choose **Add file → Upload files**.
4. Drag in the full folders using Chrome, Edge or Firefox. GitHub places the files and replaces previous versions.
5. Wait for all uploads, enter a short description such as “Add lesson 4” and choose **Commit changes**.
6. Check **Actions** after a minute or two. Green indicates successful checks. On red, open the run and look for the lesson and problem in the diagnostic. Confirm publication separately because Vercel does not wait for Actions. A failed content build leaves the previous site in place.

Upload at most 100 files at a time, each at most 25 MB. For many images, upload `public` first and `originals` separately. Omit `originals` if unnecessary.

Uploads delete nothing. Removed images or courses remain in the repository. Extra files may trigger a build warning but do not stop the site. To remove a file manually, open it on GitHub and choose **… → Delete file**.

Coordinate turns with other editors. Drafts cannot merge other people's edits. Reset the draft to start from the published site.
