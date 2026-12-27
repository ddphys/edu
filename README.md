# edu physics learning platform

Teachers will create courses, add recordings and edit lessons in the browser. The prototype includes these pages.

- **Catalog** (`#/`) shows course covers and progress.
- **Course** (`#/course/<course>`) lists lessons and problem progress below a description.
- **Lesson** (`#/course/<course>/lesson/<lesson>`) puts printable homework below the recording. Start on the cover, then use the problem list, stepwise hints, “I don't know”, attempts and XP. See [Design](docs/guides/design.md).
- **Trainers** (`#/trainers`) is visible to everyone in the header. [Friction](docs/guides/trainers.md) is the first trainer.
- **Formulas** (`./formuly/`) opens the interactive reference from the header.
- **Course editor** (`#/admin`) requires entering the address manually. No site link points to it.
- **EGE scoring form** (`#/ege`) opens from the header's EGE scoring button. Teachers can enter mock exam scores, see history, manage students and generate a results card. See the [form guide](docs/guides/ege-blank.md).

Legacy links such as `#/lesson/l1` still open the original course.

On Vercel everything runs in the browser. A [server with a database](server/README.md) is ready to install but none is rented yet. Without a server, technically skilled students can inspect answers and solutions in site files. An editor password would offer no protection. Edits affect only your browser draft until you add the exported archive contents to the repository.

## AI commands

| Chat command | Assistant action |
| --- | --- |
| Project review | Check documentation against project files and reassess constraints. |
| Send context | Prepare a summary and message for a new chat. |
| Accept context | Verify the summary against the working branch and identify where to resume. |

Point new assistants to [AGENTS.md](AGENTS.md). Include the working PR link or summary with “Accept context”.

## Documentation

| Guide | Contents |
| --- | --- |
| [Course editing](docs/guides/editor.md) | Editor, text, images, problem types, IDs, archive export and upload through GitHub. |
| [Student experience](docs/guides/student.md) | XP, number checks, problem layout, printing, in-video questions, progress and attempt log. |
| [EGE scoring form](docs/guides/ege-blank.md) | Screens, storage, exam settings and module code. |
| [Trainers](docs/guides/trainers.md) | Friction trainer internals and adding situations or levels. |
| [Design](docs/guides/design.md) | Colors, headers, homework cover, problem list, lesson results, dark theme and link previews. |
| [Developer guide](docs/guides/developer.md) | Content format, code map, new problem types and server migration. |
| [Server and database](server/README.md) | Installing on a server, accounts, backups, database tables and API. |

Plans and resources in `docs/` include

- Friction trainer [plan](docs/trainer-friction.md), [answer key checked by tests](docs/trainer-friction-tasks.md), [stages](docs/trainer-friction-impl.md) and [mockups](docs/trainer-friction-mockups/README.md).
- [Mistake review](docs/work-on-errors.md).
- [Design proposals](docs/design/README.md) with six interactive mockups.
- [Formula reference](docs/formuly/STATE.md).
- [AI prompts](docs/prompts/) and [completed specifications](docs/archive/README.md).

See [STATE.md](STATE.md) for current work and [AGENTS.md](AGENTS.md) for agent rules.

## Development

```bash
npm install
npm run dev      # development
npm test         # unit tests
npm run check    # validate public/content
npm run build    # validate content and build dist/
npm run preview  # preview locally
npm run e2e      # walk the built site in a browser with Playwright
```

Vercel automatically publishes https://ddphys.vercel.app/ on every change to `main` without waiting for tests. Merge only after the branch passes `.github/workflows/check.yml`. It runs tests, builds and walks the site on every branch, including `main`.

`e2e/walk.cjs` opens every page on desktop and mobile in both themes. It checks loading, console errors, overflow and primary button readability. It also exercises incorrect and correct answers, the attempt log, theme switch, printing, the first EGE mock exam and a friction series. It reads courses and problems from `public/content` to accommodate content changes.

See the [developer guide](docs/guides/developer.md) for implementation and migration details.
