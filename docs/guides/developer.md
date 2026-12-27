# Developer guide

See the [README](../../README.md#development) for startup, checks and publication.

## Content format

The editor writes and the site reads the same files. `public/content` is the only content source.

```
public/content/
  site.json                       site name and course order
  courses/<id>/course.json        public course data
  courses/<id>/answers.json       private course data
  courses/<id>/images/…           course images
originals/courses/<id>/images/…   uncompressed originals outside the site
```

- `course.json` holds everything visible before answering, including settings, lessons, problem statements, types, choices, field labels, hint counts and video questions without answers.
- `answers.json` holds correct answers and tolerances, hints, solutions, grading criteria and video answers with explanations. Problem records use problem `id`.

The browser currently needs both for grading. A future server will keep the private part, send public content, release hints on request and solutions after submission, and never send answer keys.

The indented JSON is readable. Manual edits are unnecessary but still validated. Editor and build share checks for duplicate IDs, missing answers or statements, absent images, invalid formulas, out-of-range video answers, unrecognized video links and more. Errors identify the location and block publication by failing the build.

Pages fetch content on opening. They request public data separately. Only grading code requests private data, so that request can disappear on migration. The editor starts with the exact published files. Course changes need no full site download.

## Code map

| Path | Responsibility |
| --- | --- |
| `src/lib.js` | Pure number parsing, XP, penalties, cooldown and video links. |
| `src/content/` | Format (`format.js`), markup (`text.js`), validation (`validate.js`) and loading (`load.js`). |
| `src/types/<type>/` | One directory per problem type. |
| `src/api/` | Progress, settings and grading interface and local implementation, attempts (`attempts.js`) and settings (`settings.js`). |
| `src/theme.js` | Theme choice, persistence and header toggle. |
| `src/components/` | Student pages. |
| `src/admin/` | Editor loaded separately from student pages. |
| `src/ege/` | Separately loaded EGE grading form. |
| `src/trainers/` | Separately loaded trainers, currently friction. See [Trainers](trainers.md). |
| `scripts/content-fs.js` | Validate `public/content` during builds and `npm run check`. |
| `tests/` | Vitest tests. |
| `e2e/` | Playwright browser walkthrough. |
| `docs/` | EGE form, mistake review plan, friction plan and key. |

## New problem type

Register one line in `src/types/index.js` and add three files in `src/types/<type>/`.

- `index.js` defines public and private data (`split`, `merge`), validation (`validate`), grading (`check`), post-answer display (`reveal`) and optional print additions (`sheet`).
- `View.jsx` renders student input.
- `Editor.jsx` renders the editor form.

`src/components/Task.jsx` and `src/api/engine.js` share the header, value, hints, “I don't know”, cooldown and solution across types.

## Server migration

Pages use async `src/api/index.js` methods for content, progress, settings (`getSettings`, `saveSettings`), hints, submissions, giving up, video responses, solution photos and attempt logs. They access neither answers nor progress storage directly. Action results include `stored` for write success. `getStorage()`, `subscribeStorage()`, `retrySave()` and `exportData()` expose failures, retries and backups.

`VITE_BACKEND=server` replaces `src/api/local.js` with `src/api/remote.js`, a network implementation of the same methods. The [server](../../server/README.md) runs browser-independent grading (`src/api/engine.js`, `src/types/*/index.js`, `src/lib.js`) unchanged. A new `api` method needs both implementations and a server route. `getViewer()` controls access to solution photos: everyone locally, signed-in students on a server.

Dependencies include `react`, `katex` for formulas and editor-only `fflate` for ZIP. Development uses `vite` and `vitest`.
