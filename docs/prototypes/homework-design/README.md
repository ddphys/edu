# Homework comparison

Open [index.html](index.html) directly in a browser. Everything needed to run it is inline. The toolbar changes the design while preserving the selected problem and progress. **Your work** uses this browser. Other menu entries are disposable examples. Use problem 6 for attachments. Printing uses the browser print dialog.

**Recommendation — 3, Studio.** The problem gets a clear reading area and one action. The familiar blue cover, lesson context and persistent index keep the student oriented. Compare 0 with 1 to isolate type, and 0 with 2 to isolate layout. This is a visual assessment. No student trial has been run.

| Option | Change |
| --- | --- |
| 0 Current | Reconstructed blue cover, continuous feed, left index or mobile progress strip. |
| 1 Type | Same structure. Choose Manrope with Golos Text, Source Serif 4 with Golos Text, or Golos Text with Source Serif 4. |
| 2 Layout | Unbounded and system text. A flat index, single problem and right-hand progress. |
| 3 Studio | Manrope and Golos Text. Blue physics illustration, indexed problems and a focused workspace. |
| 4 Journal | Source Serif 4 and Golos Text. A wide reading spread with the figure beside the text and numbered navigation above. |
| 5 Console | Golos Text and Manrope. A dark navigation rail, compact diagram and separate answer area. |

## What makes the current section feel secondary

1. At 1440 × 900, a 444 px lesson poster is followed by a 442 px blue cover. Start begins around y=893. Students have already seen most of that information.
2. A 54 px lesson title and 40 px cover in Unbounded give way to a 21 px system heading. At 390 px, heading and body are 18 and 17 px. The change of scale and face weakens continuity.
3. The 224 px navigation column starts at x=32 while the lesson and header start at x=284. The narrow detached index repeats the solved count.
4. Nearly identical pale, rounded panels give the next problem the same visual priority as the one being solved.
5. The white 480 × 220 diagram has generous blank space and creates a bright patch in dark mode. The redesigned workspaces adapt its contrast while keeping the drawing.
6. Hints and giving up share the same quiet 14 px treatment. The muted gray on the pale panel makes help look incidental.
7. On a 390 × 844 viewport the first card starts near y=221, help appears around y=772 and the original strip offers only 22 px of vertical tap area.

## Source and screenshots

The [requested demo URL](https://ddphys.vercel.app/#/course/demo) returned [Course not found](evidence/live/demo-unlisted-1440.png). The deployed catalog lists one other course. For the demo preview, the browser added only the demo ID to the catalog response. All UI, diagrams and lesson data came from the deployed site. No site changes were made.

| Source | 1440 px | 390 px |
| --- | --- | --- |
| Published first lesson | [Solving](evidence/live/published-solve-1440-light.png) | [Solving](evidence/live/published-solve-390-light.png) |
| Demo preview | [Lesson](evidence/live/demo-preview-lesson-1440.png) · [Cover](evidence/live/demo-preview-cover-1440-light.png) · [Solving](evidence/live/demo-preview-solve-1440-light.png) | [Lesson](evidence/live/demo-preview-lesson-390.png) · [Cover](evidence/live/demo-preview-cover-390-light.png) · [Solving](evidence/live/demo-preview-solve-390-light.png) |
| Demo preview, dark | [Cover](evidence/live/demo-preview-cover-1440-dark.png) · [Solving](evidence/live/demo-preview-solve-1440-dark.png) | [Cover](evidence/live/demo-preview-cover-390-dark.png) · [Solving](evidence/live/demo-preview-solve-390-dark.png) |

## Scope and verification

All six designs use the same six original problems, figures, answers, hints, solutions and 75 XP maximum from the demo’s first lesson. Author-written controls are English. Source exercises retain the published wording. Variant 0 reproduces the main interaction and styling inside the comparison shell. Its English controls, examples and review simulation differ from the live lesson. The screenshots above are the visual reference.

Offline Chrome covered all 24 combinations of six designs, 1440 × 900 and 390 × 844, light and dark. Checks included invalid input, error, two hints, the XP minimum, locked numeric parts, single and multiple choice, graphs, solution, attachment, pending review, marked feedback, correction and results. The test earned 3 + 16 + 4 + 10 + 10 + 20 = 63 XP. No horizontal overflow, failed images, external requests or console errors were observed. Browser widths simulate viewport sizes. A physical phone has not been tested.

No real uploads, class ranking or teacher accounts. Use fictional data only. Reset affects only this prototype. The standalone file contains answer keys and embedded font and KaTeX license notices.
