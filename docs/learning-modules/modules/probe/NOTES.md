# M07 · The Intrusive Meter

Mount `index.mjs` with `await mount(root, ctx)` on a host div with class `probe` and load `style.css`. The host aborts `ctx.signal` on unmount. All state stays in memory.

Choose two numbered nodes by click, Enter or Space, or use **Span**. Select **Read** on the meter or **Take reading**. Compare measured voltages in the table header with each model’s predictions. Submit a conclusion and reason. **Reset** replays the same fault. **New case** switches to a fixed transfer problem. Switching investigations keeps logged evidence.

- **Find the open** (03.1 · R7, R2, G5). A single open stops all current. Spans crossing the break read the supply, others read zero. Identify C within two readings at 12 V. Transfer requires isolating B among six within three readings at 18 V and explaining zero current.
- **Meter load** (04.1 · R7, G5). Both models give 2 V across B. Predict 4 V and 2 V across A, observe 2 V and explain why moving the meter changes the divider. At 9 V the predictions become 6 V and 3 V. Each measured 2 kΩ resistor in parallel with the 2 kΩ meter becomes 1 kΩ.
- **One short** (16.1 · R7, R8, G5). Across B, faults A, B and C predict 4.8, 0 and 8 V. A single reading must isolate C. With three equal resistors, explain why no span guarantees identification even when one observation is unique.

Ideal DC source and wires, steady state, exact voltages in source order. The meter has infinite resistance except in model II. These synthetic cases exclude real equipment and wiring. Fixed examples and multiple choice allow memorization. The divider hint supports learners unfamiliar with parallel resistance.

Run `node --check index.mjs` and `node --test checks.mjs`. Tests cover every span, limits, ambiguity, predictions, retries, transfer and delegated events with a host double. Browser layout, assistive technology and learner understanding remain unverified.
