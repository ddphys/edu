# Server and database

The site can run two ways from the same source.

| Build | Where progress lives | Who checks answers |
| --- | --- | --- |
| `npm run build` (Vercel today) | the student's browser | the browser |
| `VITE_BACKEND=server npm run build` | PostgreSQL | the server |

Nothing changes on Vercel until a server is rented and the second build is started there.

## Put it on a server

Needed: a VPS with Ubuntu 24.04 (2 GB of memory is enough) and, for HTTPS, a domain whose
`A` record points to it.

```bash
apt update && apt install -y docker.io docker-compose-v2 git
git clone https://github.com/ddphys/edu.git && cd edu/server
./deploy/install.sh ddphys.ru        # without a domain: ./deploy/install.sh
docker compose exec app node server/src/cli.js user:create --login teacher
```

The last command prints the password once. Sign in at `https://ddphys.ru/account`.
Without a domain the site is plain HTTP by IP address: good for a first look, not for students.

`install.sh` creates `server/.env` with a random database password and starts four containers:
the database, the site with its API, Caddy (HTTPS) and a nightly backup.

| Task | Command (in `server/`) |
| --- | --- |
| Invite a class | `docker compose exec app node server/src/cli.js invite --group 10A --uses 25` |
| Students and XP | `… cli.js students` |
| Frequent wrong answers | `… cli.js problems --course physics-olymp-10-11` |
| Forgotten password | `… cli.js user:password --login NAME` |
| Delete a student with all data | `… cli.js user:delete --login NAME` |
| New version from GitHub | `./deploy/update.sh` |
| Restore a backup | `./deploy/restore.sh backups/edu-….dump` |
| Logs | `docker compose logs app backup` |

Send students the printed link: `https://ddphys.ru/account#invite=…`.

**EGE form.** It is kept in the database only while the teacher is signed in; otherwise it stays in
the browser and is sent after the next sign in. The browser copy remains after signing out, so do not
use the form on a student's computer.

**Backups.** A dump is made at start and then daily in `server/backups/`, 14 are kept. They are on
the same disk as the database, so copy them elsewhere at least weekly:
`scp -r root@SERVER:edu/server/backups ./`.

## Courses

At every start the server reads `public/content`, checks it like the site build does and stores a
new revision of each changed course. Old answers keep pointing at the text the student saw. A broken
file does not take the site down: the previous revision stays.

The repository is public, so `answers.json` there is readable by anyone. For real courses keep a
private folder and set `COURSES_DIR=/path/to/it` in `server/.env`.

## Before inviting real students

1. **Answer keys.** See above: a public repository defeats the server's secrecy.
2. **Guests.** An installed server accepts answers from invited students only (`GUESTS=false`).
   With `GUESTS=true` anyone can solve without an account, as on Vercel, but a student can then open
   a private window, press «Я не знаю», read the answer and enter it under their own name.
3. **Reset.** «Сбросить прогресс» restores full XP after the solutions were seen, on the server as in
   the browser. Decide before any ranking appears. The journal keeps every reset.
4. **Address.** Browser progress belongs to one address. Progress made on `ddphys.vercel.app` will not
   appear on `ddphys.ru` by itself. Move to the permanent domain before there is much to lose.
5. **Personal data.** The database holds a login, a name, answers and photos; no email or phone. For
   students in Russia, check the requirements of 152-ФЗ (storage in Russia, consent, notice to
   Roskomnadzor).

## What is stored

| Table | Contents |
| --- | --- |
| `users`, `sessions`, `invites` | accounts and guests; only hashes of passwords, cookies and codes |
| `courses`, `content_revisions`, `site` | courses as JSON, every published version |
| `task_state`, `quiz_state` | what the site shows now |
| `events` | every answer, hint, give-up and reset, with time spent; feeds the mistake review |
| `attachments` | photos of solutions |
| `ege_documents` | the teacher's EGE scoring form |

The schema is [`migrations/001_init.sql`](migrations/001_init.sql). Change it only by adding the next
numbered file.

## Develop and check

```bash
npm ci && npm ci --prefix server
createuser --createdb --pwprompt edu && createdb --owner edu edu   # password: edu
npm start --prefix server                     # API on :3000
VITE_BACKEND=server npm run dev               # site with a proxy to it

npm test --prefix server                      # API, grading rules, access, import
VITE_BACKEND=server npm run build && node server/test/browser.check.mjs
```

The grading rules are not copied: the server imports `src/api/engine.js`, `src/types/` and the content
format used by the browser. A check compares both on every published problem. The browser side of the
server build is [`src/api/remote.js`](../src/api/remote.js).

## API

Changes require the header `x-edu: 1` (another site cannot send it). The session is an `HttpOnly`
cookie.

| Group | Paths |
| --- | --- |
| Account | `GET /api/me`, `POST /api/register`, `/api/login`, `/api/logout`, `/api/password` |
| Student | `/api/progress`, `/api/settings`, `/api/revealed`, `/api/task/{hint,submit,skip}`, `/api/quiz`, `/api/reset`, `/api/attempts`, `/api/attachments`, `/api/export` |
| Teacher | `/api/teacher/students`, `/api/teacher/problems?course=`, `/api/teacher/invites`, `/api/ege` |

## Not built yet

- Teacher screens for students, reports and photos. The data and API are ready; the screens belong to
  the new design.
- The account page is a plain placeholder, and the site has no link to it.
- Publishing from the course editor straight to the server (today: files, then `update.sh`).
- Course access by payment or group, rankings, the mistake review (stages 2 and 3 of
  [the plan](../docs/work-on-errors.md)).
- Monitoring and an automatic off-server backup copy.

## Why not the earlier branches

`claude/bold-edison-x641p9` (sign-in and roles) and `claude/brave-ramanujan-ld2prl` (VPS deploy) were
read before this was written. They are not merged and not deleted.

| Earlier | Problem | Here |
| --- | --- | --- |
| Started from the site of mid-November | `main` has moved by 145 commits; 13 merge conflicts | built on current `main` |
| Own copy of the grading rules | other XP formula, an unreadable answer like «8 м/с» cost an attempt, only number problems | one shared engine |
| Courses split into new tables | a second content format beside the editor's; editing a task changed what old answers meant | same files, versioned |
| Email and full name required, open registration | more personal data than needed, anyone could sign up | login and name, invites |
| `pg_dump \| gzip` backup script | a failed dump went unnoticed and pushed good copies out of rotation | checked dumps, tested restore |
| Uploaded images outside the backup | lost with the disk | photos are in the database |
| Nginx in one branch, Caddy in the other | two different ways to install | one `compose.yaml` |
