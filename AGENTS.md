# edu physics platform agent instructions

## Language · MIXED

Accept any input language. Always use natural Russian for the owner, including questions, updates, approvals, answers, reports, HTML, infographic labels and captions, even in Git. Avoid duplicate translations.

Write lessons, problems, grading rubrics, feedback, hints, teacher guides and teaching prompts in Russian. Keep student work and errors verbatim during review. Keep private work out of Git. Write platform, server, testing and build instructions in English. Target ddphys/edu as the canonical repository. Apply this split to research, searches, tools, agents, prompts, handoffs, docs, reviews and GitHub writing. Match each section to its subject. Use concise English for shared technical instructions and Git metadata.

Keep local names, addresses and terms exactly as written in the source, including in searches, maps and GitHub text. Never translate or transliterate them. Preserve quotes, commands, paths, identifiers, machine values and product localization. Remove repetition while preserving permissions, conditions, exceptions, exact values, evidence, uncertainty, checks and stop rules.

## Website access

For research or any browser task, diagnose failed access before dropping a source. Verify the URL and actual page content. Inspect the error or HTTP status. Distinguish DNS, TLS, timeout, outage, rate limits, sign-in, registration and network restrictions. Retry safely after a meaningful change. Respect retry delays. Compare authorized browser sessions and, when permitted, routes with and without VPN or proxy. Never bypass controls or repeat a submission blindly.

If blocked, tell the owner in Russian which page failed, what you observed and tried, the confirmed cause or what remains unknown, and the effect on the result. Ask promptly for the smallest needed action (sign-in, registration, CAPTCHA or network switch). Do not change network settings or create accounts without permission. Continue independent work and check other reliable sources. Retry the original page after the fix and verify the needed content. Never claim access without evidence.

<!-- Shared block. Keep identical across repositories. Change everywhere together. -->
## Scope

Apply these rules to repository file work. For conversation or advice, answer the question. A request for an explanation does not authorize edits.

## Start

1. Read `STATE.md` and “This project”.
2. Read the relevant plan in `docs/` if available.
3. Preserve others' unfinished changes. Consult `docs/archive/` and extensive history only for specific questions.

## Project status (STATE.md)

Always keep a short `STATE.md` at the root, even when idle.

**At the start**, compare the “Current as of” commit with recent `main` history. Reconcile later changes before relying on the summary. Tell the user if it conflicts with files, branches or PRs.

**At session end**, if anything changed, update `STATE.md` in the same PR. Refresh “Current as of”. Edit only your workstream's lines to avoid conflicts with parallel PRs.

- Aim for at most 40 lines. Keep details in the plan. Give only status, next step and a link for each workstream.
- Use only `in progress`, `awaiting decision`, `awaiting external input` (server, data, access) or `deferred`. Remove completed items. Git and plans retain history.
- Under “Open Git work”, list open PRs and branches with unmerged work. Omit merged branches.

## Preferences and constraints

Save permanent rules only on explicit user instruction. Keep one-off requests within scope. For temporary constraints, name the scope and review trigger. If an old rule materially limits a current choice, show it to the user at decision time and name the excluded option. Record standing owner decisions under “This project” in “Agreements”.

## Prevent repeat mistakes

Check the goal early. A correct explanation may skip a step students need to solve similar problems. Catch that on the first example.

For repeatable mistakes, find and change the cause, whether method, sequence, wording, diagram or code. Record the lesson where it will help next time. Refine ineffective rules. One-off fixes need no new rule.

## Git, checks and merges

- Branch from current `main`, commit and open a PR into `main`. Never push directly to `main`.
- Always open the PR yourself without waiting for a separate request. The owner has authorized this.
- For code or data, run the checks in “This project”. For docs only, check changed links and run `git diff --check`.
- Merge your own PR once checks pass, including CI where available. This includes AI instructions (`AGENTS.md`, `CLAUDE.md`, `docs/prompts/`).
- Only the owner may merge changes to owner decisions in “Agreements” unless the owner specifically commissioned the change. Otherwise leave the PR open and report it. Follow project-specific merge limits below.
- Report if merging publishes the site.
- Distinguish saved files, commits and GitHub changes (branch or `main`). If you cannot write files, provide text for manual transfer.

## Personal data

Never put student names, answers, photos or secrets in files, commits or PRs.

## Files

Git history is permanent.

- Store material as Markdown and diagrams and graphs as SVG or code.
- Compress photos to at most 300 KB before adding them.
- Keep PDFs, scans, videos and other large files on the owner's Google Drive. Commit links only.
- Build outputs such as PDFs from source. Commit generated pages only when “This project” identifies them as published directly from the repository.
- Never move existing large files or purge them from history without an owner decision.

## Commands

These commands work with any AI assistant. If it does not read instructions automatically, ask it to open `AGENTS.md` on GitHub. Original command aliases remain valid.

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

Use direct search for simple lookups. When worthwhile, [run on demand](docs/NAV.md) Serena for exact references or Graphify for module dependencies. At risk of context loss or a major transition, follow the same guide to draft a handoff and offer a switch. Moving requires explicit owner approval.
