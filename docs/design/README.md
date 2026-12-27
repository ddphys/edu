# Design proposals (December 2026)

Six interactive mockups for the student side, awaiting the owner's choice. They change nothing on the site. Trainers are out of scope at the owner's request.

The Russian report with screenshots, critique and references is a private page: https://claude.ai/artifact/DZAHuhsBbC2hLGgbM9Jpn8

| File | Name in the report | Idea |
| --- | --- | --- |
| `variants/a-today.mjs` | А · Сегодня | One next step on the home page and a focus screen for each problem |
| `variants/b-lab.mjs` | Б · Лаборатория | Predict, move a live model, then calculate |
| `variants/c-longread.mjs` | В · Лонгрид | Lesson as an article with problems inside the text |
| `variants/d-map.mjs` | Г · Карта умений | Skill map instead of a lesson list |
| `variants/e-poster.mjs` | Д · Плакат 2.0 | Current blue style with less on screen |
| `variants/f-bench.mjs` | Е · Чертёжный стол | Step-by-step solving with removable scaffolds |

```bash
npm ci                       # at the repository root, for KaTeX
cd docs/design && npm ci && npm run build
```

Each file in `dist/variants/` opens on its own. Problems, hints and solutions come from `public/content`.

## Recommendation

Use the structure of А with the current blue and Unbounded from Д. Add the model from Б only where motion changes understanding, and the steps from Е as optional help.

1. Fix the current site: explanatory feedback, no penalty in the error message, compact header, no zero counters, one problem list.
2. Home page showing the next problem from browser progress.
3. Focus screen for a problem.
4. One topic with a model, tried with three to five students.
5. After the server exists: teacher view, spaced return, lesson schedule.

## Before using mockup content

Explanations of wrong answers, the prediction question, the article text in В and the steps in Е are new teaching material written by an agent. The teacher must approve them first.

## Research limits

The "Фундамент" protocol named in the request was not found in the owner's repositories. Competitor sites were unreachable from the work environment, so references rest on text pages, studio cases and third-party teardowns. No student has tried any variant. The owner's visual preferences are recorded in `ddphys/textbook`, `docs/references.md`.
