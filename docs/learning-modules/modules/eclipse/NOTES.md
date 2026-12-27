# M13 · Cloudproof Observatory

**Orbit and Practice** use 20.5, Cloudproof the Observatory (R8, G5). Book nights, lock the plan and select every period consistent with the surviving images. The challenge chooses a possible true period and a loss maximizing ambiguity. Ties favor close predictions. After a correct reading, inspect the minimum proof or move the cloud while keeping the same orbit.

**Beacon** transfers the sampling idea from 04.2, The Backward Wheel (P2, R2). A useful snapshot separates predictions. To pass, choose two distinct times from 1–12 s, predict both flash patterns and explain why either time suffices. Any two of 4, 6 and 8 s work, including 4 and 8.

## Model and checks

An event occurs at zero and every exact period thereafter. Only listed periods are possible. Snapshots are instantaneous at integer times. Clear readings are perfect. One known erasure removes all evidence at that time. A clear miss still counts. No noise, phase drift, partial transits or probabilistic weather.

Every pair of periods must disagree at least twice. For 2, 3 and 6 days, separating each shorter orbit from 6 requires two nights from {2, 4, 8, 10} and both {3, 9}. Six four-night schedules work. Practice uses 2 and 4 days, with any two of {2, 6, 10}. A learner could memorize dates without understanding missing evidence. Ask which periods survive a different loss and why.

## Private operation

Load style.css and call `await mount(root, ctx)` on a div with class `eclipse`. Abort `ctx.signal` before unmounting. Switching activities or reopening starts fresh. Edit plan keeps the booked nights. No storage or network.

`node --check index.mjs` and `node --test checks.mjs` passed. Tests compare all 4,096 calendars per mode against independently generated event sequences, including every possible single loss on nonempty calendars. A host double exercises event wiring. Browser layout, keyboard behavior and learner response remain unverified.
