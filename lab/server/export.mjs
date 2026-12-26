import { isDeepStrictEqual } from 'node:util'
import { cleanTask, full, split } from './check.mjs'

// Each export reads its data in one statement. The caller owns the connection.
function rows(db, sql, ...args) {
  const schema = Number(db.prepare('PRAGMA main.user_version').get().user_version)
  if (![1, 2].includes(schema))
    throw new Error('Unsupported pilot schema')
  const stmt = db.prepare(sql)
  stmt.setReadBigInts(true) // One oversized integer must not abort the export.
  return stmt.iterate(...args)
}

const positive = n => Number.isSafeInteger(n) && n > 0

// Trusted teacher process only. Never expose this function through a student route.
export function exportBank(db) {
  const items = [], issues = []
  const result = rows(db, `
    SELECT t.id, t.head, t.published, r.version, r.created, r.public, r.private
    FROM main.tasks t FULL OUTER JOIN main.revisions r ON r.task_id = t.id
    ORDER BY coalesce(t.id,r.task_id), r.version`)
  let item
  for (const row of result) {
    const id = Number(row.id), version = Number(row.version)
    if (!positive(id)) {
      issues.push({ reason: row.id === null ? 'orphan-revision' : 'invalid-id' })
      continue
    }
    const head = Number(row.head)
    const published = row.published === null ? null : Number(row.published)
    if (!positive(head) || (published !== null && (!positive(published) || published > head))) {
      issues.push({ id, reason: 'invalid-pointers' })
      continue
    }
    if (item?.id !== id) {
      item = { id, head, published, draft: published === head ? null : head, revisions: [] }
      items.push(item)
    }
    if (row.version === null) continue
    const created = Number(row.created)
    if (!positive(version) || version > head || !Number.isSafeInteger(created)) {
      issues.push({ id, reason: 'invalid-metadata' })
      continue
    }
    try {
      // Only accept the pilot's complete, reversible split. Never copy unknown fields.
      const task = cleanTask(full(row))
      const stored = [JSON.parse(row.public), JSON.parse(row.private)]
      if (!isDeepStrictEqual(JSON.parse(JSON.stringify(split(task))), stored))
        throw new Error('Noncanonical task')
      item.revisions.push({ version, created, task })
    } catch {
      issues.push({ id, version, reason: 'invalid-content' })
    }
  }
  for (const { id, head, revisions } of items) {
    // v1 creates contiguous versions, starting at 1. Never loop up to a damaged head.
    if (revisions.length !== head) issues.push({ id, reason: 'incomplete-history' })
  }
  return { format: 'ddfizz.bank', version: 1, items, issues }
}

// Labels and status only. Keep keys, the full state and even released hints out of JS.
const progressSql = `
  SELECT u.hide_xp, a.id IS NOT NULL AS assigned,
    CASE WHEN json_valid(r.public) THEN
      (SELECT CASE WHEN count(*)=1 AND type='text' THEN value END FROM json_each(r.public) WHERE key='title') END AS title,
    CASE WHEN json_valid(r.public) THEN
      (SELECT CASE WHEN count(*)=1 AND type='text' THEN value END FROM json_each(r.public) WHERE key='topic') END AS topic,
    CASE WHEN json_valid(a.state) THEN
      CASE WHEN json_type(a.state)='object' THEN
        (SELECT CASE WHEN count(*)=0 THEN 'pending'
                     WHEN count(*)=1 AND type='text'
                       AND value IN ('pending','skipped','correct') THEN value END
         FROM json_each(a.state) WHERE key='status')
      END END AS status
  FROM main.users u
  LEFT JOIN main.assignments a ON a.student_id=u.id
  LEFT JOIN main.tasks t ON t.id=a.task_id AND t.id>0
    AND a.version BETWEEN 1 AND t.published AND t.published<=t.head
  LEFT JOIN main.revisions r ON r.task_id=t.id AND r.version=a.version
  WHERE u.id=? AND u.role='student'
  ORDER BY a.id`

const label = (value, limit) => typeof value === 'string' && value.length > 0 &&
  value.length <= limit && value.trim() === value

// Supply the verified student's ID from trusted context, never a request parameter.
export function exportProgress(db, userId) {
  if (!positive(userId)) throw new TypeError('Expected a positive student ID')
  let hideXp, partial = false
  const items = []
  for (const row of rows(db, progressSql, userId)) {
    if (row.hide_xp !== 0n && row.hide_xp !== 1n) throw new Error('Invalid student settings')
    hideXp = row.hide_xp === 1n
    if (!row.assigned) continue
    const { title, topic, status } = row
    if (!label(title, 120) || !label(topic, 80) || status === null) {
      partial = true
      continue
    }
    items.push({ title, topic, status })
  }
  if (hideXp === undefined) throw new Error('Student unavailable')
  return { format: 'ddfizz.progress', version: 1, hideXp, items, partial }
}
