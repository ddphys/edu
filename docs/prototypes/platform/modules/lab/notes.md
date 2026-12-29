# Offline physics lab

## Learner flow

Choose a topic or search by title, variable, unit in a prompt or formula. Select an experiment and move either slider. The drawing is schematic. The plot samples 101 values of the horizontal variable with the other parameter fixed. Each model is monotone on its configured positive domain or at n = 0 for radioactive decay. The plot uses both endpoints to scale the current and initial curves together. Its vertical scale and the numeric substitution appear after a valid prediction. The dotted guides locate the current point. A dashed reference curve appears when the second parameter differs from its default.

Enter a nonnegative decimal with a comma or point and no unit. The absolute tolerance is 0.005 from the unrounded value in the displayed unit, plus 1e-9 for floating-point boundaries. At a midpoint the explanation gives the exact value, rounds half up and shows both inclusive limits. Scenario 20 squares integer centimetres before unit conversion for slider calculations and saved explanations. The SVG curve still uses continuous metres. Moving a slider clears stale feedback and input.

The quiz has ten fixed questions with explanations and links to the relevant experiments. Numeric practice and quiz progress are separate. The calculator is a temporary 12-point self-assessment with weights 1 × 8 and 2 × 2. No grades or XP.

## Integration and persistence

Open lab with integer params.scenario (1–43) or params.skill (1–25). Scenario wins. Unknown inputs fall back to the first matching skill or experiment 1. Keep scenario IDs and quiz order stable within event version lab1. The bank uses the common practice skill order in skills/handoff.md.

Only a student writes, always through api.result for their own ID. Do not add a second store. Event IDs are scoped by module and student in the database.

- lab1-p-<scenario>-<uid> records a distinct practice answer. An unconfirmed retry of the same response reuses its ID. Older numeric suffixes remain readable. Each distinct correctly answered scenario contributes one to completion regardless of repeated attempts.
- lab1-q-<run>-<question> accepts the first committed response for a question across tabs. If the stored correctness differs from the local choice, the review identifies the other tab's result. The last run resumes at its first unanswered question. The best score considers only completed runs. A retake starts persisting with its first response.

Teacher previews never write. Progress uses visible events filtered by selected student. Parent access, if exposed by the shell, is linked and read-only. Assistant preview never reads lab outcomes. The shell controls route availability. Drafts, sliders, calculator marks, filters and non-student quiz previews live only for the mounted session. The watcher refreshes the relevant fragments on remote commits. The synchronous disposer releases all handlers and the subscription.

## Verification

Run node --check lab/app.js and node --test lab/tests.cjs lab/qa.cjs from modules. The Node harness mounts the registered module with a mock root and API. The independent lab/qa.cjs suite checks predictions, both curves and marker coordinates across the slider grid. Browser layout, keyboard behavior and IndexedDB integration require the HQ browser pass. No browser or network used here.
