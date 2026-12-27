# Project status

Current as of 2026-12-27, `main` at `fe30647`. PR #37 proposes a separate status update.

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
| Server and database | awaiting external input | Push access for `rullina`, then a PR for owner review. No server is rented yet. | [Guide](server/README.md) |

## Open Git work

- `rnd/ddfizz-lab-20261227` — local DDFizz pilot. Leave unmerged for owner review.
- [PR #37](https://github.com/ddphys/edu/pull/37), `work/general-review-20261211` — project audit, readiness and first pilot plan.
- [PR #32](https://github.com/ddphys/edu/pull/32), `claude/nifty-cerf-mxhxrn` — deferred draft formula builder pilot with Opus fixes.
- [PR #30](https://github.com/ddphys/edu/pull/30), `work/formula-input` — deferred ChatGPT implementation, included in full in PR #32.
- `claude/project-thread-1rncub` — PostgreSQL server for the current site, awaiting a PR and owner review.
- `claude/bold-edison-x641p9`, `claude/brave-ramanujan-ld2prl` — old sign-in and VPS drafts, replaced by the server branch.

## Owner decisions pending

- Keep the teacher's EGE scoring form link in the student header or remove it.
- Choose the source platform and material format for the real course.
- Connect ddphys.ru to Vercel, then replace `ddphys.vercel.app` in README and in `og:url` and `og:image` in `index.html`.
- Approve the formula cards and expandable examples.

## Next step

The README indexes guides in `docs/guides/` and completed specifications in `docs/archive/`. Follow the owner's next request.
