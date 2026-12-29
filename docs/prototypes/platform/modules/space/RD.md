# Space feasibility · slides 10–11

Retain both midpoint exercises in `space/app.js`. Drag rotates the orthographic SVG camera. Named edge buttons resolve overlaps. Grade in model coordinates.

`model()` computes the KLM plane normal by cross product, selects midpoints within 10⁻⁸ cm of the plane and sorts them by angle around their centroid. `inspect()` matches path prefixes against both directions from every start. For cube K → L, trim the invalid suffix after K before suggesting CD at step 2.

## Offline experiment

A Node test compared `inspect()` with shared-face adjacency for every permutation. Both checks accepted exactly 12/720 cube and 8/24 prism paths. All 592 off-plane substitutions flagged the correct step. Triangle areas sum to 75√3 and 50 cm² respectively. At 78 N normal load, mean pressure p = 10F/S gives 6.0 and 15.6 kPa.

Setting BK/BC = ¼ leaves only two midpoints among six intersections. CD intersects at 9/14 of its length from C. For arbitrary points, intersect every edge using signed endpoint distances, deduplicate vertex hits, handle coplanar edges and reject collinear givens.

## Integration and cost

Merge each solid’s path, checks and answer via `api.update(studentId,…)`. Keep failed drafts for retry. Verify read-only teacher replay via `api.watch` and offline reload in HQ.

One developer reusing the shell would need 24–40 hours including QA across both layouts and themes. Allow 1–3 hours/month for regression checks and fixes. First-year estimate is 36–76 hours excluding free placement and hosting.
