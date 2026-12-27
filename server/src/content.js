// Courses in the database. The source stays what it was: site.json, course.json and answers.json
// made by the site editor. Import validates them with the same rules as the site build and saves a
// new revision of every changed course.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { checkContentDir } from '../../scripts/content-fs.js'
import { mergeCourse, paths } from '../../src/content/format.js'
import { errorsOnly, formatIssues } from '../../src/content/validate.js'
import { courseTasks } from '../../src/lib.js'
import { tx } from './db.js'

export async function importContent(pool, dir) {
  const { issues } = checkContentDir(dir)
  const errors = errorsOnly(issues)
  if (errors.length) throw new Error(`Errors in ${dir}:\n${formatIssues(errors)}`)

  const read = (rel) => JSON.parse(fs.readFileSync(path.join(dir, rel), 'utf8'))
  const site = read(paths.site)
  const changed = []
  await tx(pool, async (db) => {
    await db.query('SELECT pg_advisory_xact_lock(727275)')
    for (const [position, id] of (site.courses ?? []).entries()) {
      const course = read(paths.course(id))
      const answers = read(paths.answers(id))
      const hash = crypto.createHash('sha256').update(JSON.stringify([course, answers])).digest('hex')
      const added = await db.query(
        'INSERT INTO content_revisions (course_id, hash, course, answers) VALUES ($1, $2, $3, $4) ON CONFLICT (course_id, hash) DO NOTHING RETURNING id',
        [id, hash, JSON.stringify(course), JSON.stringify(answers)],
      )
      if (added.rowCount) changed.push(id)
      const { rows } = await db.query('SELECT id FROM content_revisions WHERE course_id = $1 AND hash = $2', [id, hash])
      await db.query(
        `INSERT INTO courses (id, position, published, revision_id) VALUES ($1, $2, true, $3)
         ON CONFLICT (id) DO UPDATE SET position = $2, published = true, revision_id = $3`,
        [id, position, rows[0].id],
      )
    }
    // A course removed from site.json is hidden; students' history stays.
    await db.query('UPDATE courses SET published = false WHERE NOT (id = ANY($1))', [site.courses ?? []])
    await db.query('INSERT INTO site (data) VALUES ($1) ON CONFLICT (id) DO UPDATE SET data = $1', [JSON.stringify(site)])
  })
  return { courses: site.courses ?? [], changed }
}

// At startup: a broken course file must not take down a server that already has courses.
export async function importAtStart(pool, dir, log = console) {
  try {
    const { courses, changed } = await importContent(pool, dir)
    log.log(`courses: ${courses.join(', ')}; updated: ${changed.join(', ') || 'none'}`)
  } catch (e) {
    const { rows } = await pool.query('SELECT 1 FROM courses LIMIT 1')
    if (!rows.length) throw e
    log.error(`Courses were NOT updated, the previous version stays online.\n${e.message}`)
  }
}

export function createContentStore(pool) {
  const cache = new Map() // revision id → parsed course

  async function site() {
    const { rows } = await pool.query('SELECT data FROM site')
    if (!rows.length) return null
    const published = await pool.query('SELECT id FROM courses WHERE published ORDER BY position')
    return { ...rows[0].data, courses: published.rows.map((r) => r.id) }
  }

  // The current revision of a published course, with answers. null if there is no such course.
  async function course(id, db = pool) {
    const { rows } = await db.query('SELECT revision_id FROM courses WHERE id = $1 AND published', [id])
    if (!rows.length) return null
    const revision = rows[0].revision_id
    if (!cache.has(revision)) {
      const r = (await db.query('SELECT course, answers FROM content_revisions WHERE id = $1', [revision])).rows[0]
      const full = mergeCourse(r.course, r.answers)
      cache.set(revision, { revision, pub: r.course, priv: r.answers, full, tasks: new Map(courseTasks(full).map((t) => [t.id, t])) })
    }
    return cache.get(revision)
  }

  return { site, course }
}
