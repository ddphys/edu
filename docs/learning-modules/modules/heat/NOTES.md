# M08 · Beat the Tutor

Mount `index.mjs` with `await mount(root, ctx)` in a `.heat` container with `style.css` and the pilot theme. Abort `ctx.signal` before unmounting. Reopening or selecting an activity starts it fresh. **Edit answer** keeps the previous choices. No storage, services or dependencies.

## Experiences

- **The Tutor Moves Last** (06.4, G5 and R8). Choose 1–300 whole grams of water, identify the most damaging reply and forecast the final temperature. Replay changes the beam without changing the verdict. The tutor can choose any temperature in the interval. Replay samples whole degrees.
- **Balance the Thermometer** (12.1, G5, G1 and P3). Replace cold water with copper. Choose mass or heat capacity and predict the new balance point. The beam represents a weighted mean. Block height is relative within each view.

## Physics and review

Perfect insulation, negligible vessel heat capacity, constant specific heats, one final temperature and no phase changes. Heat lost equals heat gained. Use weights mc, cancelling c for like materials. At positive mass the mean increases with the cold temperature. At 30 °C, 150 g ties and 151 g wins. At 200 g the maximum is 46.7 °C. Swapping 300 g of water for copper moves 35 °C to 66.9 °C. Forecast tolerance is ±0.05 °C. Strict wins use unrounded heat differences.

For transfer, try **Blind check** without the beam or prior feedback. Require both the correct inequality and exact boundary on the first attempt for each new problem. Copper requires m > 250 g. Aluminium requires m > 210 g at the warmest reply. The module checks each submission without recording attempts. A learner may copy the visual pattern or miss the worst reply. Ask them to justify equality and the endpoint independently.

Run `node --check index.mjs` and `node --test checks.mjs` here. Seven checks cover input, all 6,300 water replay combinations, equality, models, transfer, retry, reset and simulated mount events. The fixture cannot verify browser layout, theme contrast, keyboard or screen-reader behavior. No learner testing.
