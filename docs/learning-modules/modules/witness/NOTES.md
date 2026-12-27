# One More Frame

- **04.2 · The Backward Wheel** (P2, R2). Choose which speeds fit, then capture ten regular frames or one at 50 ms. Read the inserted angle separately from the speed inference. If you took the single shot first, try the longer sequence after solving.
- **19.2 · What Happened Between Frames?** (R6, G5, P2). Compare one and three cycles, then use “consecutive” to decide which history survives. A matching set of observations can hide whole cycles.

## Model and transfer

Ideal instantaneous images, one distinctive mark, uniform rotation. Measure clockwise from the top, reducing 360° × rate in rev/s × elapsed seconds modulo 360°. At 100 ms, −1 and +9 rev/s both give 324°. At 50 ms they give 342° and 162°. Only the supplied candidates are compared.

The mass starts at the centre moving right. The two traces use displacement A sin(2πnt/2) for time t in seconds and n = 1 or 3 cycles over 2 s. The table rounds displacement to 0.1% of amplitude. Exact sixth-second steps include all four extra crossings. Consecutive crossings imply a 2 s period.

Transfer requires both fan predictions before revealing the spinning frame. Rest stays at 0°. At 20 rev/s and 25 ms expect 180°. Different timing tests 40 rev/s at 18.75 ms (270°). A learner might guess the halfway shot or count turning points as crossings. Check the second prediction and the four crossing times.

## Operation and checks

Call `await mount(root, ctx)` on a host div with class `witness`. Use thumbnails, arrow buttons, the native slider or the frame table. Restart resets all stages. Abort `ctx.signal` before unmounting. No autoplay, persistence or network.

`node --check index.mjs` and `node --test checks.mjs` passed. Tests cover physics, choices, invalid input, transfer, scrub bounds and lifecycle with a host double. Original SVG stills represent the photos. Browser layout, assistive technology and learner outcomes remain unverified.
