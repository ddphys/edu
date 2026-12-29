# Project status

Local classroom checked 2026-12-29 against `main` at `da4ae68`. This draft remains based on #55 at `a9ae860`. Other workstream dates are unchanged.

## Workstreams

| Workstream | Status | Next step | Details |
| --- | --- | --- | --- |
| Friction trainer | in progress | Proceed to levels 3–4 after teacher review of levels 1–2. | [Plan](docs/trainer-friction-impl.md) |
| Formula reference | awaiting decision | Review three demo cards and approve the example layout. | [Status](docs/formuly/STATE.md) |
| Design refresh | awaiting decision | Choose a mockup. Recommended: А with the current blue. | [Proposals](docs/design/README.md) |
| Mistake review | awaiting external input | Resume log transfer when the server is available. | [Plan](docs/work-on-errors.md) |
| Formula answer builder | deferred | Pilot ready in draft PR #32. Resume on owner decision. | [Stopping point](docs/formula-input.md#stopping-point) |
| Hide XP | awaiting external input | Stage 1 checkbox merged. Teacher indicator and ranking filter need the server. | [Plan](docs/hide-xp.md) |
| Launch preparation | awaiting decision | Migrate a real course from another platform. The site still has placeholders. | [Student fixes](https://github.com/ddphys/edu/pull/36) |
| Platform modules | awaiting decision | Prototypes run through ChatGPT (`proto/<id>` draft PRs, keep open). Owner selects. | [Plan](https://claude.ai/artifact/42F6yEyz7LkQwCtqarWbdL) |
| Server and database | awaiting decision | Windows task installed. Simulated disk and profile loss passed. Module staging awaits a browser folder grant. Decide off-device recovery and retention. No deployment or merges. | [Classroom](server/HOMEWORK.md) · [Checks](server/VERIFICATION.md) |

## Open Git work

- [PR #32](https://github.com/ddphys/edu/pull/32), `claude/nifty-cerf-mxhxrn` — deferred draft formula builder pilot. Includes all of closed PR #30.
- [PR #56](https://github.com/ddphys/edu/pull/56), `proto/homework-design` — offline homework comparison.
- [PR #57](https://github.com/ddphys/edu/pull/57), `proto/platform` — offline platform and workflow experiments.
- [PR #61](https://github.com/ddphys/edu/pull/61), `proto/platform-db` — classroom, scheduled second-disk backups and recovery kit on #55.
- [PR #55](https://github.com/ddphys/edu/pull/55), `claude/project-thread-1rncub` — PostgreSQL server for the current site, for owner review.
- `claude/bold-edison-x641p9`, `claude/brave-ramanujan-ld2prl` — old sign-in and VPS drafts, replaced by the server branch.

Closed without merge on 2026-12-27, branches kept as idea sources:

- [PR #46](https://github.com/ddphys/edu/pull/46) — DDFizz local pilot in `lab/`.
- [PR #49](https://github.com/ddphys/edu/pull/49) — 18 offline activities and module ideas.
- [PR #37](https://github.com/ddphys/edu/pull/37) — audit of 2026-12-11 and pilot plan.

## Owner decisions pending

- Keep the teacher's EGE scoring form link in the student header or remove it.
- Choose the source platform and material format for the real course.
- Connect ddphys.ru to Vercel, then replace `ddphys.vercel.app` in README and in `og:url` and `og:image` in `index.html`.
- Approve the formula cards and expandable examples.

## Next step

The README indexes guides in `docs/guides/` and completed specifications in `docs/archive/`. Follow the owner's next request.
