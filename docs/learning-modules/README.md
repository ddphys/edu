# DDFizz learning modules

Offline review only. No production imports, routes, deployment configuration, site data or answer keys change. Keep this branch unmerged until the owner chooses individual exercises. The Russian-language prototypes use fictional inputs and require teacher review.

## Try and select

From this folder, run `python build.py` with Python 3.10 or newer. Open the generated studio-preview.html locally. The file contains every exercise and needs no server. Play three rounds of six cards. Try an exercise before deciding, or use the card directly. Swipe left to reject, right to keep. The down arrow defers and the up arrow opens the exercise. Skipping leaves a card undecided. Revisit any card on the map. Once at least two are kept, optional pairwise votes determine a favorite without changing the shortlist.

Download a standalone HTML collection with only selected activities, a source ZIP, a decision list, or a JSON backup. The JSON format accepts earlier reviews and also saves the current tournament. Use the source ZIP only for development. Briefs, research records and developer notes retain their original language. Browser storage is best effort. Student work resets when an exercise closes. Keep personal data out of notes.

To test from this folder in PowerShell, run `node --test (Get-ChildItem modules/*/checks.mjs).FullName`. From a POSIX shell run `node --test modules/*/checks.mjs`. Use Node 22 or newer.

## Evidence

[Idea inventory](ideas.json) contains 156 proposals across 13 themes. Twenty research assignments contributed 120 ideas and six synthesis sets added 36. Each record links an interaction to a risk, a transfer task and reference IDs. The 16 references cover eight Russian-language resources, five international projects and three studies. Product observations and proposed tests do not establish effectiveness.

[Module index](modules.json) maps each of the 18 selected experiments to its source ideas. Each folder includes an original brief, teaching notes, scoped CSS, a standalone ES module and numerical or interaction tests. The coordinator completed interrupted submissions for M01, M05, M11, M12, M14, M15, M17 and M18. M11, M12, M15, M17 and M18 needed new UI around existing models.

## Integration boundary

Load the selected style.css and create a fresh div with its slug as a class. Call `await mount(root, ctx)` from its index.mjs. Provide ctx.user with id, name, the listed role and hideXp, ctx.signal from a new AbortController and a plain text ctx.toast callback. Abort and call any returned cleanup before removing the div. The studio demonstrates the theme and host controls. Integration, lessons with students and pedagogical approval remain separate decisions.
