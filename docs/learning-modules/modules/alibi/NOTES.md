# Motion Alibis

- **Give the Driver an Alibi** (02.1 · R2, G5, P2). Predict, then save two 60 m trips in 6 s. Only one may exceed 12 m/s. Scrub the same clock to compare positions and speeds.
- **Beat the Extra Reading** (05.6 · G5, R8, R2). Choose a reading at 1, 2 or 3 s. Keep 2 m/s there and at 0 and 4 s. Construct an 8 m trip and a longer one. Each shows a possibility, without identifying the actual journey.

## Model and transfer

Forward travel, exact measurements, nonnegative rates and straight segments. Sum interval duration times mean endpoint rate. Peaks occur at knots. Equality with the limit is legal. The speed grid uses 0.1 m/s and the power grid uses 1 W. Even the smallest area change of 0.025 m survives rounding to three decimals.

For transfer, classify two 10 s histories using exactly 600 J each, one at or below 100 W throughout and one above it at some time. Then keep both end powers at 100 W over a minute and enter a different midpoint power and its correct energy in kJ. The risk is confusing average with peak or treating one feasible graph as proof. Saved comparisons and delayed explanations expose both errors.

## Operation and checks

Load style.css and call await mount(root, ctx) on the host’s .alibi element. Drag circles, type values with decimal points or commas, or use the arrow keys or step buttons. Squares stay fixed. Restart case clears that investigation and keeps unlocked stages. Remount to clear all data. Replay is manual, with no animation.

Run node --check index.mjs and node --test checks.mjs. Tests cover decisions, boundaries, input, integration, saved pairs, resets, transfer, navigation and abort using a simulated host. Browser rendering, real pointer capture, touch and assistive technology remain unverified. The editor samples a limited family of graphs and does not model acceleration or heater hardware limits.
