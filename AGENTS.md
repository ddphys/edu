# edu physics platform agent instructions

## Language · MIXED

Accept any input language. Use natural Russian for the owner, including questions, approvals, updates, reports, HTML and infographic labels or captions, even in Git. Avoid duplicate translations.

Write lessons, problems, grading rubrics, feedback, hints, teacher guides and teaching prompts in Russian. Keep student work and errors verbatim during review. Keep private work out of Git. Write platform, server, testing and build instructions in English. Target ddphys/edu as the canonical repository. Apply this split by subject to research, searches, tools, agents, prompts, handoffs, docs, reviews and GitHub writing. Use concise English for shared technical rules and Git metadata.

Keep local names, addresses and terms verbatim, including in searches and GitHub. Never translate or transliterate them. Preserve quotes, commands, paths, identifiers, machine values and localization. Keep permissions, conditions, exceptions, exact values, evidence, uncertainty, checks and stop rules intact.

## Website access

On a failed source, verify URL, content and error or HTTP status. Distinguish DNS, TLS, timeout, outage, rate limits, sign-in, registration and network restrictions. Compare authorized sessions and, if permitted, routes with and without VPN or proxy. Respect retry delays. Retry safely after meaningful changes. Never bypass controls or blindly resubmit. Network changes and new accounts require permission.

If blocked, promptly report the page, symptoms, attempts, known cause or uncertainty and impact. Request only the needed action (sign-in, registration, CAPTCHA or network switch). Continue independent work with other reliable sources. Recheck the original after the fix. Claim access only on verified content.

<!-- Synchronize shared decisions and exceptions across all copies in the project language. -->
## Scope

Apply these rules to file work. Give advice and explanations without edits.

## Start

Check the working branch and preserve others’ changes. Read “This project”, `STATE.md` and the relevant part of the plan in `docs/`. Open archives and long histories only for a specific question.

## Project status (STATE.md)

Keep `STATE.md` at the root even when idle. Before relying on it, compare its revision with recent `main` commits. Account for later changes, branches and PRs affecting the task. Report conflicts with files or Git and any missing access.

In the same PR update the date, verified revision and your rows when status, next step, blockers, unfinished Git work or accuracy changes. Skip date-only changes and listing the PR itself if the summary will remain accurate after merge. At handoff and project review reconcile the full list of open PRs and unmerged branches. Remove merged and completed items from the summary. Leave history in Git and plans.

Aim for 40 lines. Give each workstream a next step, plan link and one status — `in progress`, `awaiting decision`, `awaiting external input` (server, data, access) or `deferred`.

## Preferences and constraints

Record permanent rules in “Agreements” under “This project” only on explicit owner instruction. Keep one-off requests in scope. Give temporary limits a scope and review trigger. At decision time show any rule that materially limits the choice and the option it excludes.

## Prevent repeat mistakes

Check the goal on the first example. Can the learner solve a similar task independently? For recurring errors fix the cause in method, sequence, wording, diagram or code. Record the lesson where it applies and refine ineffective rules. Skip rules for one-offs.

## Git, checks and merges

- Branch from current `main`, commit and open a PR into `main` yourself. The owner has authorized this. Never push directly to `main`.
- For code or data run the checks under “This project”. For docs only, check changed links and run `git diff --check`.
- After checks including configured CI pass, merge your PR, including `AGENTS.md`, `CLAUDE.md` or `docs/prompts/`. Project-specific limits below take precedence. Only the owner merges edits to “Agreements” unless they specifically requested that decision change. Otherwise leave that PR open and report it.
- Flag site publication on merge. Distinguish files, commits, GitHub branches and `main`. If files cannot be written, supply text for transfer.

## Personal data

Never put student names, answers, photos or secrets in files, commits or PRs.

## Files

Git history persists. Use Markdown for material and SVG or code for diagrams and graphs. Compress photos to at most 300 KB. Keep PDFs, scans, videos and large files on the owner's Google Drive and commit links only. Build outputs from source. Commit generated pages only when “This project” identifies them as published directly from this repository. Only the owner may decide to move large files or purge them from history.

## Commands

Only on request. Keep command aliases for any assistant. If needed, open `AGENTS.md` on GitHub.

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

Use direct search for simple lookups. When worthwhile, [run on demand](docs/agents/NAV.md) Serena for exact references or Graphify for module dependencies. At risk of context loss or a major transition, follow the same guide to draft a handoff and offer a switch. Moving requires explicit owner approval.
