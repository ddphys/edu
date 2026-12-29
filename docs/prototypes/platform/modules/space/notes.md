# Space · pages 10–11

Offline classic script and scoped CSS. No packages or network. The shell owns navigation, permissions, storage and outcome deduplication.

## Construction

- Drag to rotate. Arrow keys rotate a focused diagram. Hold Shift to pan. Zoom and reset affect only the current camera.
- Tap or click midpoint circles, or use the matching edge buttons in sequence. Tapping the last point undoes one step. Select the first point after three or more vertices to check closure, or use the explicit check button.
- The KLM plane comes from the cross product of KL and KM. Both exercises are defined so every intersection is an edge midpoint. The model keeps midpoints at signed distance below 1e-8 cm in magnitude, orders them by polar angle about their centroid and sums triangle areas. The camera uses orthographic projection and face visibility for hidden lines. Assessment uses 3D coordinates.
- Any cyclic starting vertex and either direction are valid. A failed prefix identifies the first bad step. Repair keeps the valid prefix and suggests a neighbouring midpoint. A successful check locks the contour and enables a view along the plane normal. The next exercise uses a separate stamp with this footprint.
- The cube has 10 cm edges. The regular hexagon has side 5√2 cm and area 75√3 cm². The right prism has a 6–8–10 cm base and height 10 cm. Its rectangular section has area 50 cm². For a uniform normal load of 78 N, mean pressure in kPa is 780 divided by the area in cm². Accept a comma or point and include both limits of ±0.05 kPa around the unrounded model value. The comparison uses equally scaled decimal integers locally. Storage still receives the original answer string.
- Free movement of intersections along edges would require a general plane–edge intersection algorithm. This version supplies only the two fixed midpoint tasks.

## State and permissions

Use `api.go('space',{studentId,shape})`. Both parameters are optional. Only the teacher can select a visible pupil. Shape is `cube` or `prism`, defaulting to the last changed solid, then the cube. Linked parents are read-only on a direct mount. Assistants and empty rosters read no pupil data. Teachers inspect and rotate the saved model. No manual grades or XP changes.

Each pupil key stores `{last,cube?,prism?}`. Each shape stores `{path,checked,tries,answer,submitted,attempt,revision}`. Path indices refer to lower ring, upper ring and vertical edges in vertex order. Preserve this order on upgrades. Only the pupil writes. A changed pressure input is saved as a draft with no result. Checking a numeric answer creates a new attempt ID, persists it and then calls `api.result` for practice skill 10 with 0 or 1 point. Retry reuses the ID. Invalid formats never post. Correct answers end the attempt. The study link opens skill 10.

Writes are serialized through `api.update`. Each reducer verifies the solid revision and preserves the rest of the fresh pupil record. Errors keep the current draft and prevent in-module transitions until retry or explicit conflict reload. The watcher refreshes remote revisions. Camera and hint state are local. The disposer releases listeners and the subscription.

## Local checks

Run `node --check space/app.js`, `node space/tests.cjs` and `node space/qa.cjs --strict` from the modules root. The suites use Node with simulated DOM and API objects. After rebuilding, HQ can add `--bundle` to the last command. Browser layout, real IndexedDB, navigation and inter-tab delivery still require integrated QA.
