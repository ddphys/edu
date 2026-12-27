# Worst-Case Bridge · M10

Mount `index.mjs` with `mount(root, ctx)` on a `.supports` div with `style.css` loaded. The host aborts `ctx.signal` on unmount. No persistence. Reset clears both activities.

## 1 · Place supports

Drag the triangles or use the keyboard sliders in 0.1 m steps. Lock the gap before the rival picks the lowest required reaction. A tie selects the left end. Inspect other positions without changing the verdict, open the calculation or move the supports and retry.

The uniform 4 m plank weighs 200 N. With a 600 N point load at x, its combined centre is (400 + 600x) / 800 in metres. The two reactions vary linearly in opposite directions, so testing both ends covers the continuous load range. Only A = 0.5 m and B = 3.5 m achieve the minimum 3 m gap. A zero reaction allows marginal balance. A negative required reaction means contact fails. The unloaded support then exerts zero force and the other dynamic force is outside this model.

## 2 · Find the mass

Predict both the end mass and the leg that unloads. Compare the limit with ±1 kg, then try changed dimensions. The 30 kg bench gives 30 × 0.6 / 0.4 = 45 kg at either end. Cases two and three give 48 kg on the left and 27 kg on the right. Transfer requires the correct mass and unloaded leg on a new bench. Ask for the opposing moments to distinguish reasoning from guessing.

## Basis and limits

Foundation 1.6.0 cards 16.3 (The Closest Supports) and 03.4 (Bet on Balance). G5 informs the unseen trial, P1 the prediction before reveal and R4 the separation of interpretation from drawing. Arrow lengths are schematic.

Ideal rigid bodies, point contacts without adhesion, gradual vertical loading and g = 10 N/kg. The level sketch shows the instant under test. No tipping motion, bending, impact or real structural guidance. Zero margin is a mathematical boundary only.

`node --check index.mjs` and `node --test checks.mjs` cover syntax, 16,400 load configurations, equilibrium, contact limits, parsing, transfer, event transitions, reset, abort and CSS scope. The event harness has no layout engine. Browser rendering, touch interaction, keyboard focus and screen reader behavior remain unverified.
