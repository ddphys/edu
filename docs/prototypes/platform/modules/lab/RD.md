# Lab R&D · slides 28–29

Keep the shared engine in `lab/app.js`. Its 43 physics scenarios span six topics. Reuse each record for topic filters, formula search, two bounded sliders and a 101-point SVG curve. Check predictions within ±0.005 of the unrounded result. Reveal the solution and vertical scale after a valid attempt.

Only students submit through `api.result`. Rebuild progress from visible lab events per student. Count distinct solved scenarios and the best completed ten-question run. Preserve scenario IDs when editing the bank. Keep the local 12-point example calculator separate from grades and XP. Use offline scripts without external links.

## Experiment

Node checked 18,594 slider pairs. All outputs were finite and accepted at two decimals. This checks consistency only.

Across 685 adjacent second-slider steps, automatic scaling left the SVG curve unchanged 299 times in 35 scenarios. In «Разгон тележки» at 3 с, doubling acceleration from 2 to 4 м/с² doubles distance from 9 to 18 м.

Modeling the dashed default curve proposed in `UX.md` on the same scale eliminated identical plots. Maximum displacement across both paths stayed below one SVG unit on 34 steps versus 51 with fixed per-scenario axes. Prefer the overlay plus a textual direction cue. Verify readability at 390 and 1440 px.

## Estimated labor

Assuming the existing shell, allow 43–86 h for content, 24–40 h for shared features and 12–20 h for QA. Build totals 79–146 h. One monthly correction and regression checks add 2–5 h/month. First year totals 103–206 h.
