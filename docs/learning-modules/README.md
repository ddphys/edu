# DDFizz learning modules

Offline review only. No production imports, routes, deployment configuration, site data or answer keys change. Keep this branch unmerged until the owner chooses individual exercises. The English prototypes use fictional inputs and require teacher review.

## Try and select

From this folder, run `python build.py` with Python 3.10 or newer. Open the generated studio-preview.html locally. The file contains every exercise and needs no server. In Review, mark Keep, Later or Reject. Export can save the kept modules as a ZIP or back up decisions and notes as JSON. Browser storage is best effort. Student work resets when an exercise closes. Keep personal data out of notes.

To test from this folder in PowerShell, run `node --test (Get-ChildItem modules/*/checks.mjs).FullName`. From a POSIX shell run `node --test modules/*/checks.mjs`. Use Node 22 or newer.

## Evidence

[Idea inventory](ideas.json) contains 156 proposals across 13 themes. Twenty research assignments contributed 120 ideas and six synthesis sets added 36. Each record links an interaction to a risk, a transfer task and reference IDs. The 16 references cover eight Russian-language resources, five international projects and three studies. Product observations and proposed tests do not establish effectiveness.

[Module index](modules.json) maps each of the 18 selected experiments to its source ideas. Each folder includes an original brief, teaching notes, scoped CSS, a standalone ES module and numerical or interaction tests. The coordinator completed interrupted submissions for M01, M05, M11, M12, M14, M15, M17 and M18. M11, M12, M15, M17 and M18 needed new UI around existing models.

## Integration boundary

Load the selected style.css and create a fresh div with its slug as a class. Call `await mount(root, ctx)` from its index.mjs. Provide ctx.user with id, name, the listed role and hideXp, ctx.signal from a new AbortController and a plain text ctx.toast callback. Abort and call any returned cleanup before removing the div. The studio demonstrates the theme and host controls. Integration, localization, lessons with students and pedagogical approval remain separate decisions.
