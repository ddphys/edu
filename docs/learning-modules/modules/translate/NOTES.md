# Diagram Translator · M06

- **Fix One Panel** (07.1 · R5, G2, P2). Find the unsupported claim and predict the motion before inspecting a replay. Right is positive. A 2 kg cart starts at x = 0 m with v = +3 m/s. A constant net force of −2 N gives a = −1 m/s². At 3 s the cart turns at 4.5 m. At 4 s it is at 4 m with v = −1 m/s. Repair C and predict left to unlock 1–3 N comparisons.
- **Move the Zero** (07.2 · R2, G1). Predict which graph changes and give x at 2 s. A cyclist starts 6 m east of a gate and rides west at 2 m/s. With east positive, moving zero to the start gives x = −2t in SI units, so x(2 s) = −4 m. Only position shifts. Reversing the axis negates both coordinates and velocities. The road stays fixed.

**Operation.** Mount with `await mount(root, ctx)` inside the host’s `.translate` container. A complete prediction opens inspection even on a miss. Use the time slider, graph, replay or jump buttons. The dashed graph is the original gate frame when distinct. Reduced motion uses endpoint jumps. Reset affects the active exercise. Switching exercises retains local work. Abort or call the returned cleanup to discard it.

**Transfer.** Both checks must pass. At the top of a drag-free vertical throw, v = 0 m/s and a = −10 m/s² with up positive. For the eastbound train, west positive gives x₀ = +40 m and v = −5 m/s. The caption wording or graph movement may cue a guess. The signed answers test a new setting but cannot establish the learner’s reasoning.

**Limits and checks.** One-dimensional motion, 0.1 s samples, whole-metre origin steps, separate force and velocity scales. Inputs accept signed decimals with a point or comma. Run `node --check index.mjs` and `node --test checks.mjs`. Node tests use control doubles. Browser layout, assistive technology and learner use remain unverified.
