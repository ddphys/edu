# Sheets · slides 5–8, 13

In `app.js`, keep the 720×520 SVG grid, separate pupil and staff paths, and point-to-segment eraser. Canvas could reduce thumbnail DOM size but still needs stroke geometry for selective erasing and undo.

Autosave completed strokes through `api.update` per pupil. Retain failed strokes and deduplicate retries by ID. On `api.watch`, patch visible thumbnails and open sheets without replacing focused inputs. `database.js` reloads all records per notification. Its fallback refreshes on focus.

Show help age even on inactive tasks. Measure elapsed time from first visit through first success, including absences. Count valid numeric submissions only. Before publishing frozen geometry to `public.board`, inspect both layers for signatures. All groups and parents can view it.

## Experiment

All five `tests.cjs` cases passed in Node. Two additional simulations with real handlers and a mock store exposed `slice(0,-1)` failures.

- Teacher draws A, assistant draws B, teacher undoes. A remained. Expect B.
- Pupil draws C and D, erases D, then undoes. Neither remained. Expect both.

Track inverse operations per editor and page. Remove added IDs or restore erased and cleared strokes in order, preserving concurrent additions.

Repeat both cases in `file://` tabs during browser QA. Require identical layers after reload. Measure release-to-display latency over 100 red strokes (proposed p95 ≤500 ms).

## Estimated effort

One engineer, existing shell, four pupils, three tasks, no server or video. Build and QA 24–40 hours, maintenance 2–4 hours/month for regression checks and fixes. Year one 48–88 hours.
