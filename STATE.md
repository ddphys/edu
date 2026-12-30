# Project status

Platform and recovery checked 2026-12-30 against `main` at `3cc97d0`. Other workstream dates are unchanged.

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
| Platform modules | awaiting decision | All 14 modules passed local recovery after collector changes. Keep the separate stores and product drafts until the owner selects. | [Plan](https://claude.ai/artifact/42F6yEyz7LkQwCtqarWbdL) |
| Backend and VPS deployment | awaiting decision | A PostgreSQL classroom runs locally. No rented server, production deployment or merge. | [Draft #61](https://github.com/ddphys/edu/pull/61) |

## Open Git work

- [PR #32](https://github.com/ddphys/edu/pull/32), `claude/nifty-cerf-mxhxrn` — deferred draft formula builder pilot. Includes all of closed PR #30.
- [PR #64](https://github.com/ddphys/edu/pull/64), `proto/platform` — [modules and synthetic recovery](docs/prototypes/platform/modules/windows/README.md).
- [PR #61](https://github.com/ddphys/edu/pull/61), `proto/platform-db` — local classroom on [PR #55](https://github.com/ddphys/edu/pull/55).
- [PR #56](https://github.com/ddphys/edu/pull/56), `proto/homework-design` — homework options.
- `claude/bold-edison-x641p9` — deferred sign-in, roles and invitations.
- `claude/brave-ramanujan-ld2prl` — deferred automatic VPS deployment.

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
