// Offline logical round trip for generated fixtures only. Never run on user data.
// Migrations rebuild the schema. PostgreSQL encodes and decodes rows, preserving
// bytea, JSON, arrays and microsecond timestamps without JavaScript conversions.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { migrate, tx } from '../src/db.js'

const tables = [
  'ddphys_local_classroom', 'schema_migrations', 'users', 'classroom_groups', 'sessions', 'invites',
  'content_revisions', 'courses', 'site', 'task_state', 'quiz_state', 'events',
  'requests', 'attachments', 'ege_documents', 'homework_assignments',
  'homework_submissions', 'homework_reviews',
]

const quote = name => '"' + name.replaceAll('"', '""') + '"'
export const digest = data => createHash('sha256').update(data).digest('hex')

async function sequences(db) {
  const { rows } = await db.query("SELECT sequencename FROM pg_sequences WHERE schemaname='public' ORDER BY 1")
  return rows.map(r => r.sequencename)
}

export async function snapshot(pool) {
  const { rows } = await pool.query("SELECT tablename FROM pg_tables WHERE schemaname='public'")
  assert.deepEqual(rows.map(r => r.tablename).sort(), [...tables].sort(), 'Update fixture table coverage')
  const data = {}, counters = {}
  for (const table of tables) {
    // Keep each PostgreSQL representation intact. Sorting full bytea JSON in the
    // database spills past the classroom temp-file cap with one 3 MiB upload.
    const { rows } = await pool.query('SELECT to_jsonb(t)::text AS data FROM public.' + quote(table) + ' t')
    data[table] = '[' + rows.map(row => row.data).sort().join(',') + ']'
  }
  for (const name of await sequences(pool)) {
    const result = await pool.query('SELECT last_value, is_called FROM public.' + quote(name))
    counters[name] = result.rows[0]
  }
  return JSON.stringify({ data, counters })
}

export async function restore(pool, backup) {
  const { data, counters } = JSON.parse(backup)
  await pool.query('CREATE TABLE ddphys_local_classroom (created_at timestamptz DEFAULT now())')
  await migrate(pool, () => {})
  await tx(pool, async db => {
    await db.query('DELETE FROM schema_migrations')
    for (const table of tables) {
      const { rows } = await db.query(
        "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 AND is_generated='NEVER' ORDER BY ordinal_position",
        [table])
      const columns = rows.map(r => quote(r.column_name)).join(',')
      await db.query(
        'INSERT INTO public.' + table + ' (' + columns + ') OVERRIDING SYSTEM VALUE SELECT ' +
        columns + ' FROM jsonb_populate_recordset(NULL::public.' + table + ', $1::jsonb)', [data[table]])
    }
    for (const name of await sequences(db)) {
      const { last_value, is_called } = counters[name]
      await db.query('SELECT setval($1::regclass, $2, $3)', ['public.' + quote(name), last_value, is_called])
    }
  })
}
