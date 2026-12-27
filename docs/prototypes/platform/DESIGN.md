# Physics homework design

[Open the prototype](index.html) · [Demo and verification](README.md) · [Ten homework workflows](SCENARIOS.md) · [Physics ideas](IDEAS.md)

The [lesson workspace](index.html#school) uses a linked course list and three lesson tabs. The [Foxford walkthroughs](FOXFORD.md) explain the hierarchy. The [design comparisons](AWARDS.md) explain why solving a problem and checking written work have independent controls. The prototype implements the course hierarchy and status links. The remaining ideas are research proposals.

Compare [three other interactions](SCENARIOS.md#three-ways-to-work). Compare the four visual choices and the six earlier tools using the same task. Visual choices change presentation. Rooms change how students plan, sketch, navigate, or revisit tasks. Both use the same grading flow.

[«Плакат» desktop](evidence/poster-1440.png) · [«Волна» narrow view](evidence/wave-390.png) · [«Резонанс» narrow view](evidence/resonance-390.png) · [Task map](evidence/map-1440.png) · [Ballistics](evidence/experiment-1440.png)

## What to compare

| View | Try this | Observe |
| --- | --- | --- |
| «Студия» | Open a task from the blue diagram poster. Find the hint price and return to the diagram with the keyboard open. | Can students keep track of the next step and their typed answer? |
| «Плакат» | Move from the orange headline panel and sharp diagonals to the problem. | Does the contrast help students spot the main action? |
| «Волна» | Read a task in dark mode with the green palette and fine lines. | Can students distinguish the trajectory from the background? |
| «Резонанс» | Select «2 ∶ 3» and move «Фаза». The bright Lissajous curve shows the current phase. Faint curves show other values. | Does the display prompt an experiment or distract from «Начать домашнюю работу»? |
| «Атлас» | Find an assignment by deadline and solved count. | Can students choose without opening each assignment? |
| «Траектория» | Open a task from its point on the arc, then find it by name in the list. | Do students remember position, number, or name? |
| «Баллистика» | Change launch angle, select «Пуск» and pause at the apex. | Can students explain why markers 0.2 seconds apart in time have different spatial gaps? |

«Траектория» marks task numbers. «Баллистика» marks projectile positions at equal time intervals using *g* = 9.81 m/s². «Бросок с башни» specifies *g* = 10 m/s². Use the problem's value to answer.

## Eight design references outside education

Awards apply to the cited website versions in the listed years.

| Project and award | Design observation |
| --- | --- |
| UNESCO Stolen Objects Museum · Awwwards Site of the Day, 2026 | A lobby, baobab and separate halls give visitors landmarks. [Award record](https://www.awwwards.com/sites/unesco-stolen-objects-museum) |
| Bruno Simon · CSS Design Awards Website of the Year, 2019 | Visitors drive a car between projects in 3D space. [Award record](https://www.cssdesignawards.com/woty/bruno-simon-portfolio/36090/) · [Navigation examples](https://www.awwwards.com/sites/bruno-simon-portfolio) |
| The Boat · Awwwards Site of the Day, 2015 | Scrolling sets the pace of the SBS graphic novel and moves black-and-white illustrations in layers. [Award record](https://www.awwwards.com/sites/the-boat) |
| The Fold · CSS Design Awards Website of the Day, 2026 | A press delivers a folded newspaper. The fold becomes part of the interface. [Award record](https://www.cssdesignawards.com/sites/the-fold/50839/) · [Project description](https://www.awwwards.com/sites/the-fold) |
| Dmitry Glukhovsky · CSS Design Awards Website of the Day, 2026 | Chapter numbers and counts show the structure of archive sections of different lengths. [Award record](https://www.cssdesignawards.com/sites/dmitry-glukhovsky/49616/) · [Author's archive](https://www.glukhovsky.com/articles) |
| Lando Norris · CSS Design Awards Website of the Month, 2026 | The race calendar puts track characteristics beside schedules and results. [Award record](https://www.cssdesignawards.com/wotm/lando-norris/48899/) · [Calendar](https://landonorris.com/calendar) |
| Nike Reactor · CSS Design Awards Website of the Year, 2018 | Visitors build a runner and see it in motion. [Award record](https://www.cssdesignawards.com/woty/nike-reactor/32856/) · [Project description](https://www.awwwards.com/sites/nike-reactor) |
| The Rechabite · CSS Design Awards Website of the Day, 2026 | Color and motion change on scroll to indicate movement between venue floors. [Award record](https://www.cssdesignawards.com/sites/the-rechabite/50650/) |

## Twelve interface experiments

These proposals use existing tasks, grading and XP rules.

1. **Diagram bookmark.** Keep an outline on the last task when students return to the map. Reopen at the same line of the solution.
2. **Margin contents.** Show six titles at the edge on wide screens. On phones, tap the number to open the list at the current row.
3. **Two diagram scales.** Tap a trajectory segment to zoom. Keep an overview inset with a viewport box and return control.
4. **Archive filter.** Use «Жду проверки» to show submitted work in «Атлас». Restore the selected assignment's scroll position when clearing the filter.
5. **Hint fold.** Show number and cost while closed. Reveal one hint at a time with the typed answer still visible.
6. **Text-to-diagram link.** Tap *α* in the statement to highlight the angle arc. Tap the arc to return to the given values.
7. **Tracing-paper solution.** After the answer, reveal diagram layers step by step or all at once.
8. **Two roots.** Extend the tower parabola before launch with a dashed line. Place the negative root before *t* = 0.
9. **Second trace.** Pin a faint trace of the first throw and change one parameter with both trajectories at the same scale.
10. **Missing frame.** Remove one equal-time marker. Ask the student to place it and compare with the computed position.
11. **Two notebook versions.** Switch between original and corrected photos on one page. Keep teacher markers attached to their source image.
12. **Attempt ledger.** Align starting value, error costs, hint costs and final XP by task. Show photo scores separately.

## Choosing a visual design

Give three to five students the same short route. Rotate visual-choice order, use a clean demo session per run and cover both themes at 390 and 1440 px. This is a proposed study.

1. After five seconds, ask for the next task and amount of work left. Record the answer verbatim.
2. In «Бросок с башни», ask the hint cost before opening it. Submit 3, open one hint, then submit 2,3. Verify **20 − 4 − 5 = 11 XP**.
3. Ask students to find the explanation, submit a sample photo and return to the teacher's comment. Record extra transitions, accidental XP charges and requests for help.
4. Ask which screen feels like a lesson in a strong school and what gave that impression. Compare the response with observed behavior.

Drop candidates that lose typed data, clip formulas, or obscure the hint cost. Prefer repeated independent completion. In a small group, recurring obstacles carry more weight than differences of a few seconds. Use the [room study](SCENARIOS.md) to compare the six workflows.
