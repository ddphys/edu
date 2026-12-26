# Trainers

Short series run separately from courses without XP or course progress. See `docs/trainer-friction.md` for decisions, `docs/trainer-friction-tasks.md` for answers and `docs/trainer-friction-impl.md` for stages.

- `#/trainers` lists trainers. `#/trainers/friction` shows all levels unlocked, unfinished ones marked coming soon. `#/trainers/friction/<level>` opens a series.
- Each series has 10 problems in random order with random mirroring (left/right and slope orientation) and slope angle. The bar shows completed problems. The counter shows ✓ correct out of answered.
- Choose static, sliding, none or cannot determine without calculation, then direction. Skip direction for the last two types. All required steps must be right on the first try.
- Errors highlight the right option, show the friction arrow and explain why. Choose step-by-step help or continue. Repeat mistakes later in the same series with a mirrored diagram and different angle. Replace an unseen problem to keep 10. Never repeat an error on the last problem or on a repeat.
- Log answers in `edu-attempts-v1` under course `trainer-friction` with the situation number (e.g. `1.2`) in `task` and response in `input` (`rest`, `slide`, `none`, `unknown` and `left`, `right`, `up`, `down`).
- Load Manrope for text and STIX Two Text for forces from `@fontsource/*` only with trainer code. No Google Fonts requests.
- Stage 1 covers levels 1–2. Follow the implementation plan for levels 3–7.

## Code map

| Path | Responsibility |
| --- | --- |
| `src/trainers/Trainers.jsx` | List and level map loaded via `lazy` in `App.jsx`. |
| `src/trainers/engine.js` | Pure functions for the 10-item queue, retries and count with injected randomness. |
| `src/trainers/friction/scenes/` | Situation templates by level with text, diagram, answer and reason from the key. |
| `src/trainers/friction/instance.js` | Apply mirroring and angle, check answers, select direction buttons and explain steps. |
| `src/trainers/friction/Play.jsx` | Problem, feedback card and results. |
| `src/trainers/draw/` | SVG drawing with `geometry.js` for mirror, rotation and arrows, and `Scene.jsx`. |
| `src/trainers/trainers.css` | `tr-` styles and light and dark palettes. |

Add situations as objects in `scenes/levelN.js`. Register levels in `scenes/index.js` and `friction/levels.js` (`ready: true`). Register new trainers in `TRAINERS` in `src/routes.js`.

`tests/trainers.test.js` checks every situation and mirror against `docs/trainer-friction-tasks.md`. Type, direction and explanation must match exactly. Change the key first with teacher approval.
