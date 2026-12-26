# Friction direction trainer plan

Build confidence identifying friction in EGE problem 26 (mechanics with justification). Full problems are too hard at first. Progress from a block on a table through slopes, moving supports, stacked bodies, acceleration and rotation to complete exam problems.

Design this first trainer so others (tension, momentum, signs of projections) can sit alongside it without rework.

## Student flow

1. Show Trainers beside XP on every student page.
2. `#/trainers` lists one Friction card with level progress.
3. `#/trainers/friction` shows a map like the course lesson list. Unlock all levels immediately.
4. `#/trainers/friction/<level>` serves one short problem at a time.

### One problem

Show bodies, supports, velocity **v**, acceleration **a** and applied force **F** arrows. Add one or two lines below, e.g. a stationary block or a board pulled right with a slipping block.

Highlight the body. Ask for friction type first (static, sliding, none or indeterminate without calculation), then direction along the contact surface where applicable. Later levels ask about every contact, e.g. board on block, block on board and floor on board.

Show correctness, the right arrow and a short explanation. Repeat errors later in a different form, mirrored or at another angle.

### Explanation algorithm

1. Which surfaces touch the body? Friction acts only at contacts.
2. Does the body slip relative to the support? Use relative velocity in the support frame. Sliding friction opposes that velocity.
3. Without slipping, friction is static or absent. Which way would the body start sliding relative to the support without friction? Static friction opposes that tendency. When the body must accelerate with the support, static friction provides that acceleration.
4. By Newton's third law, friction on the support is equal and opposite.
5. If the tendency requires numbers (e.g. an uphill pull above or below $mg\sin\alpha$), answer “cannot determine without calculation” and show the deciding condition.

## Levels

| Level | Topic | Examples |
| --- | --- | --- |
| 1 | Fixed horizontal support | Rest without horizontal forces (none). Push without motion (static against F). Coasting (sliding against v). Pull at an angle. Move left under a rightward force (oppose v). |
| 2 | Incline | Rest or slide down (uphill). Continue up after a push or steady pull (downhill). Hold with a parallel force (depends on magnitude). Press against a wall (up along wall). |
| 3 | Moving support | Place a box on a horizontal conveyor (along belt until speeds match, then none). Lift it on an inclined belt (uphill). Belt faster or slower than box. |
| 4 | Stacked bodies | Pull the board or block. Move together (static) or slip (sliding). Block slides onto board. Separate third-law forces on board and block. Smooth or rough floor. |
| 5 | Acceleration and traction | Box on accelerating or braking truck. Walking or starting to walk (forward friction). Driven and free wheels. Block pressed against front wall of accelerating cart. |
| 6 | Rotation | Coin on uniformly turning disk (inward) or speeding disk (inward plus tangential). Cornering car. Block inside rotating cylinder (upward). |
| 7 | Problem 26 style | Bodies linked over pulley with one on table or incline. Block on board on incline. Identify all friction forces and types across multiple contacts. |

Progress within a level from obvious cases to common traps.

- Friction can point along motion on a conveyor or when walking.
- Sliding friction opposes relative velocity regardless of applied force.
- Measure velocity relative to the support, even when it moves over the ground.
- A stationary block on a horizontal table need not experience friction.
- Include friction on the board from the block, opposite to that on the block.
- On inclines friction can point downhill.

## Implementation plan

- Load a separate bundle on demand like the editor and EGE form. Only visitors to trainers download it.
- Register `#/trainers`, `#/trainers/<trainer>` and `#/trainers/<trainer>/<level>` in `src/routes.js`. Put the header button in `src/App.jsx`.
- Under `src/trainers/`, use small seeded functions in `friction/scenes/` to vary left/right, angle and moving body. Return diagram description, question, answer and explanation steps. About 40 templates yield hundreds of variants.
- `draw/` generates theme-aware SVG for supports, inclines, blocks, boards, belts, pulley and string, disks, v / a / F arrows and highlights. The original sketch included arrow controls. Follow the direction button decision below.
- `engine.js` manages the level queue, retries and completion condition.
- Planned local progress key `edu-trainers-v1` is separate from course progress. Send answers to `src/api/attempts.js` for future teacher review (mistake review plan).
- Test every template for a single answer consistent with the explanation across variants. Mirroring must mirror answers. In `e2e/walk.cjs` open the trainer and try wrong and right answers, including mobile and dark mode.

## Stages

| Stage | Deliverable |
| --- | --- |
| 0 | Trainers button, list and empty level map |
| 1 | Diagram drawing, answers, explanations and levels 1–2, complete |
| 2 | Levels 3–4, moving support, stacked bodies and multiple contacts |
| 3 | Levels 5–6 |
| 4 | Level 7, student feedback refinements and error summary |

Publish after each stage for the teacher to review on a phone and decide what to change.

## Decisions

- Ask type before direction. Use choice buttons below the diagram (left/right, uphill/downhill, etc.). Never use diagram arrows for input.
- Practice only. No passed-level markers, XP or course scoring. Open all levels immediately. Show Trainers to everyone from the first stage.
- Use the level table and coded templates. No editor needed.
- Teacher prototype problem 168102 is a reference only. Avoid a school virtual lab appearance.
- Follow `docs/trainer-friction-mockups/maket-B2.png`. Use game cards, large text, one step per screen, card buttons and a light feedback card with a colored top stripe. Avoid a jarring dark overlay. Support dark mode.
- Show the correct counter (✓ 6 of 8), progress through 10 problems, results after the tenth and another series option.
- Give a brief hint with help and continue buttons. Animate the switch between classroom and support frames.

## Next

See `docs/trainer-friction-tasks.md` for all answers and `docs/trainer-friction-impl.md` for staged implementation.
