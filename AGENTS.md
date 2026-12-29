# edu physics platform agent instructions

## Language · MIXED

Any input language. Use natural Russian without duplicate translations for all owner communication, including approvals, reports, HTML and infographic captions, even in Git.

Write lessons, problems, grading rubrics, feedback, hints, teacher guides and teaching prompts in Russian. Keep student work and errors verbatim during review. Keep private work out of Git. Write platform, server, testing and build instructions in English. Target ddphys/edu as the canonical repository. Match prompts, research, tools, agents, handoffs, docs and GitHub writing to their subject. Use concise English for shared rules and Git metadata.

Keep local names, addresses and terms verbatim even in searches, maps and GitHub. Preserve quotes, commands, paths, identifiers, data and localization. Retain authority, conditions, exceptions, values, evidence, uncertainty, checks and stop rules.

## Website access

Verify actual content. On failure follow the [access checks](docs/prompts/access.md) before dropping a source. Never bypass controls. Network changes and new accounts require permission.

<!-- Synchronize shared decisions and exceptions across all copies in the project language. -->
## Scope

Answer advice and explanation requests without edits.

## Start

Before editing check the branch, preserve existing work and apply “This project”. When resuming, check the relevant part of `STATE.md`. Consult plans, archives or history for a specific question.

## Project status (STATE.md)

Keep root `STATE.md`. Check relevant rows against subsequent `main`, PR and branch changes. Report conflicts and missing access. Reconcile the full queue at project review.

If merging would make the summary outdated, update your rows, date and checked revision in that PR. For unfinished work only, give Git changes, blockers, plan link, next action and status — `in progress`, `awaiting decision`, `awaiting external input` (server, data or access) or `deferred`.

## Preferences and constraints

Only explicit owner instructions add to “Agreements”. Scope temporary limits and name their review trigger. Explain constraints that affect an owner decision.

## Prevent repeat mistakes

For learning materials, check that the first example lets a student solve a similar problem independently. Fix recurring errors at the source. Avoid new rules for one-off failures.

## Git, checks and merges

- Branch from current `main`, commit and open a PR into `main`. Never push directly to `main`.
- For code or data run the checks under “This project”. For docs, check changed links and run `git diff --check`. Test changed tooling on affected workflows.
- Merge your PR, including guidance and prompts, after checks and configured CI pass. “This project” takes precedence. For “Agreements” leave the PR open for the owner and report it unless they explicitly requested that specific decision change.
- Flag site publication on merge. Distinguish files, commits, GitHub branches and `main`. If files cannot be written, supply text for transfer.

## Personal data

Never put student names, answers, photos or secrets in files, commits or PRs.

## Files

Use Markdown for material, SVG or code for diagrams and graphs, and photos up to 300 KB. Link PDFs, scans, videos and large files on the owner’s Google Drive. Build from source. Commit generated pages only if “This project” lists them as directly published. Only the owner decides on large file moves or history purges.

## Commands

Only on request. Preserve aliases across assistants.

- **Project review** (`Ревизия проекта`) — run a [project review](docs/prompts/project-review.md).
- **Send context** (`Передача контекста`) — use “Send context” in the [handoff guide](docs/prompts/handoff.md).
- **Accept context** (`Принять контекст`) — use “Accept context” in the [same guide](docs/prompts/handoff.md).
<!-- End shared block -->

## This project

Vercel publishes the physics site at https://ddphys.vercel.app/ automatically from `main` without waiting for tests. The owner bought ddphys.ru but has yet to connect it.

The platform uses React and Vite. The formula reference uses Vue and TypeScript. From the root, run `npm ci`, `npm test`, `npm run build` and `npm run e2e` in order. The walkthrough requires Playwright and Chromium. See [CI](.github/workflows/check.yml) and the reference [demo test](docs/formuly/STATE.md#build-and-check).

### Agreements

| Rule | Scope | Review trigger |
| --- | --- | --- |
| Agents may make any changes in PRs with no site impact and merge after checks pass. Such PRs touch only `docs/`, `AGENTS.md`, `CLAUDE.md`, `STATE.md`, `README.md`, `tests/`, `e2e/` and `.github/`. Only the owner manually merges PRs affecting site builds or content (`src/`, `public/`, `index.html`, `formuly/`, `scripts/`, `package.json`, `package-lock.json`, `vite.config.js`). Agents open those PRs, wait for checks and report the link. | All `ddphys/edu` PRs. Publication from `main` is immediate. | Owner decision. |
| Change answer keys and teacher solutions only with teacher consent. | All features and learning materials, including the [trainer key](docs/trainer-friction-tasks.md). | Teacher agreement. |

Plans cover the [trainer](docs/trainer-friction.md), [implementation sequence](docs/trainer-friction-impl.md), [formula reference](docs/formuly/STATE.md), [mistake review](docs/work-on-errors.md), [formula answer builder](docs/formula-input.md) and [hiding XP](docs/hide-xp.md). See the [README index](README.md#documentation) for guides in `docs/guides/`. Completed specifications live in `docs/archive/`.

## Code navigation and chat handoff

Search text directly. When useful, use [Serena for references or Graphify for dependencies](docs/NAV.md). For unfinished work at risk of context loss or a major transition offer [one continuation](docs/prompts/handoff.md). Continue here until the owner explicitly approves a switch.
