// Portable classroom v1. Only local constants supply SQL identifiers.
// The caller authenticates the stream and discards a failed target database.
import { createHash } from 'node:crypto'
import { readdir } from 'node:fs/promises'
import { migrate, tx } from './db.js'

// Foreign-key order. Primary key columns come first (the marker has no key).
// ! identity, + generated, ? nullable. Types use pg_type.typname.
const layout = {
  ddphys_local_classroom: [0, 'created_at:timestamptz?'],
  schema_migrations: [1, 'name:text applied_at:timestamptz'],
  users: [1, 'id:int8! role:text login:text? name:text password_hash:text? group_name:text settings:jsonb created_at:timestamptz last_seen_at:timestamptz'],
  classroom_groups: [1, 'group_name:text teacher_id:int8'],
  sessions: [1, 'token_hash:text user_id:int8 expires_at:timestamptz'],
  invites: [1, 'id:int8! code_hash:text role:text group_name:text max_uses:int4 uses:int4 expires_at:timestamptz disabled:bool created_at:timestamptz'],
  content_revisions: [1, 'id:int8! course_id:text hash:text course:jsonb answers:jsonb imported_at:timestamptz'],
  courses: [1, 'id:text position:int4 published:bool revision_id:int8'],
  site: [1, 'id:bool data:jsonb'],
  task_state: [3, 'user_id:int8 course_id:text task_id:text state:jsonb status:text+? xp:int4+? updated_at:timestamptz'],
  quiz_state: [4, 'user_id:int8 course_id:text lesson_id:text question:int4 saved:jsonb'],
  events: [1, 'id:int8! user_id:int8 course_id:text task_id:text? kind:text input:jsonb? ms:int4? hints:int4? errors:int4? revision_id:int8? source:text client_id:text? at:timestamptz'],
  requests: [2, 'user_id:int8 request_id:text response:jsonb created_at:timestamptz'],
  attachments: [1, 'id:uuid user_id:int8 course_id:text task_id:text name:text mime:text data:bytea created_at:timestamptz'],
  ege_documents: [1, 'owner_id:int8 data:jsonb updated_at:timestamptz'],
  homework_assignments: [1, 'id:int8! teacher_id:int8 group_name:text revision_id:int8 course_id:text lesson_id:text title:text request_id:text? due_at:timestamptz? created_at:timestamptz task_ids:_text? notes:text recording:text published_notes:text? published_recording:text?'],
  homework_submissions: [1, 'id:int8! assignment_id:int8 student_id:int8 attachment_id:uuid created_at:timestamptz request_id:uuid?'],
  homework_reviews: [1, 'submission_id:int8 teacher_id:int8 score:int4 max_score:int4 comment:text marks:jsonb created_at:timestamptz'],
}
const tables = Object.keys(layout)
const sequences = tables.filter(t => layout[t][1].includes('!')).map(t => t + '_id_seq')
const migrations = ['001_init.sql', '002_homework.sql', '003_assigned.sql',
  '004_materials.sql', '005_submission_requests.sql', '006_classroom_groups.sql']
const record = value => JSON.stringify(value) + '\n'
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b)

function check(ok, reason = 'Invalid portable classroom backup') {
  if (!ok) throw new Error(reason)
}

async function checkFiles() {
  const files = await readdir(new URL('../migrations/', import.meta.url))
  check(equal(files.filter(f => f.endsWith('.sql')).sort(), migrations), 'Unsupported classroom migrations')
}

async function checkMigrations(db) {
  const { rows } = await db.query('SELECT name FROM public.schema_migrations')
  check(equal(rows.map(r => r.name).sort(), migrations), 'Classroom migration mismatch')
}

async function checkSchema(db) {
  await db.query("SET LOCAL TIME ZONE 'UTC'; SET LOCAL bytea_output = 'hex'; SET LOCAL DateStyle = 'ISO, YMD'; SET LOCAL row_security = off")
  const { rows } = await db.query(`
    SELECT c.relname, c.relkind, a.attname, a.attnum, t.typname, a.attnotnull,
           a.attidentity, a.attgenerated, i.indkey::text AS pk
    FROM pg_class c
    LEFT JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
    LEFT JOIN pg_type t ON t.oid=a.atttypid
    LEFT JOIN pg_index i ON i.indrelid=c.oid AND i.indisprimary
    WHERE c.relnamespace='public'::regnamespace AND c.relkind IN ('r','p','f','v','m','S')
    ORDER BY c.relname, a.attnum`)
  const names = [...new Set(rows.map(r => r.relname))].sort()
  check(equal(names, [...tables, ...sequences].sort()), 'Classroom relation mismatch')
  for (const table of tables) {
    const [length, fields] = layout[table]
    const cols = rows.filter(r => r.relname === table && r.relkind === 'r')
    const pk = cols.slice(0, length).map(c => c.attnum).join(' ')
    const actual = cols.map(c => c.attname + ':' + c.typname +
      (c.attidentity === 'a' ? '!' : c.attidentity) + (c.attgenerated === 's' ? '+' : c.attgenerated) +
      (c.attnotnull ? '' : '?')).join(' ')
    check(actual === fields && (cols[0].pk ?? '') === pk, 'Classroom schema mismatch in ' + table)
  }
  const seq = await db.query(`SELECT sequencename FROM pg_sequences WHERE schemaname='public'
    AND data_type='bigint'::regtype AND increment_by=1 AND min_value=1 AND NOT cycle`)
  check(equal(seq.rows.map(r => r.sequencename).sort(), [...sequences].sort()), 'Classroom sequence mismatch')
  await checkMigrations(db)
}

// Omit SQL NULL input. JSON null remains an explicit value.
function projection(table) {
  return table === 'events'
    ? "CASE WHEN t.input IS NULL THEN to_jsonb(t) - 'input' ELSE to_jsonb(t) END"
    : 'to_jsonb(t)'
}

export async function* captureRows(pool) {
  await checkFiles()
  const db = await pool.connect()
  let committed = false
  try {
    await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
    await db.query('LOCK TABLE ' + tables.map(t => 'public.' + t).join(',') + ' IN ACCESS SHARE MODE')
    await checkSchema(db)
    // Sequence reads are outside MVCC. Concurrent inserts can leave safe gaps.
    const states = {}
    for (const name of sequences) {
      const { rows } = await db.query('SELECT last_value::text, is_called FROM public.' + name)
      states[name] = rows[0]
    }
    const hash = createHash('sha256')
    const header = record({ version: 1, tables, migrations, sequences: states })
    hash.update(header)
    yield header
    for (const table of tables) {
      const [length, fields] = layout[table]
      const order = fields.split(' ').slice(0, length).map(f => f.split(':')[0]).join(',') || 'created_at'
      await db.query(`DECLARE portable NO SCROLL CURSOR FOR SELECT (${projection(table)})::text AS data
        FROM public.${table} t ORDER BY ${order}`)
      let count = 0
      while (true) {
        const { rows } = await db.query('FETCH NEXT FROM portable')
        if (!rows.length) break
        const line = '{"row":' + rows[0].data + '}\n'
        hash.update(line)
        yield line
        count++
      }
      await db.query('CLOSE portable')
      const end = record({ table, count })
      hash.update(end)
      yield end
    }
    await db.query('COMMIT')
    committed = true
    yield record({ sha256: hash.digest('hex') })
  } finally {
    if (!committed) await db.query('ROLLBACK').catch(() => {})
    db.release()
  }
}

function insertSql(table) {
  const fields = layout[table][1].split(' ').filter(f => !f.includes('+'))
  const names = fields.map(f => f.split(':')[0])
  // jsonb_populate_record converts JSON null to SQL NULL. Extract JSONB directly.
  const values = names.map((n, i) => fields[i].includes(':jsonb') ? `$1::jsonb -> '${n}'` : 'r.' + n)
  return `INSERT INTO public.${table} AS t (${names.join(',')}) OVERRIDING SYSTEM VALUE
    SELECT ${values.join(',')} FROM jsonb_populate_record(NULL::public.${table}, $1::jsonb) r
    RETURNING (${projection(table)})::text = $1::text AS exact`
}

export async function restoreRows(pool, lines) {
  await checkFiles()
  const input = lines[Symbol.asyncIterator]()
  const hash = createHash('sha256')
  const counts = {}
  async function read(include = true) {
    const { value, done } = await input.next()
    check(!done && typeof value === 'string' && !/[\r\n]/.test(value))
    if (include) hash.update(value).update('\n')
    return value
  }
  try {
    const header = await read()
    const states = JSON.parse(header).sequences
    check(states && equal(Object.keys(states), sequences))
    check(header === JSON.stringify({ version: 1, tables, migrations, sequences: states }))
    for (const name of sequences) {
      const state = states[name]
      check(state && equal(Object.keys(state), ['last_value', 'is_called']) &&
        typeof state.last_value === 'string' && /^[1-9]\d{0,18}$/.test(state.last_value) &&
        typeof state.is_called === 'boolean')
    }
    const existing = await pool.query("SELECT 1 FROM pg_class WHERE relnamespace='public'::regnamespace LIMIT 1")
    check(!existing.rowCount, 'Restore requires a new database')
    await pool.query('CREATE TABLE public.ddphys_local_classroom (created_at timestamptz DEFAULT now())')
    await migrate(pool, () => {})
    return await tx(pool, async db => {
      await checkSchema(db)
      await db.query('DELETE FROM public.schema_migrations')
      for (const table of tables) {
        const sql = insertSql(table)
        let count = 0
        while (true) {
          const line = await read()
          if (!line.startsWith('{"row":{')) {
            check(line === JSON.stringify({ table, count }))
            break
          }
          check(line.endsWith('}}'))
          const { rows } = await db.query(sql, [line.slice(7, -1)])
          check(rows.length === 1 && rows[0].exact, 'Row mismatch in ' + table)
          count++
        }
        counts[table] = count
      }
      check(await read(false) === JSON.stringify({ sha256: hash.digest('hex') }))
      check((await input.next()).done)
      await checkMigrations(db)
      await db.query('SET CONSTRAINTS ALL IMMEDIATE')
      for (const name of sequences) {
        const { last_value, is_called } = states[name]
        await db.query('SELECT setval($1::regclass, $2::bigint, $3::boolean)', ['public.' + name, last_value, is_called])
      }
      return { counts, tables: tables.length, sequences: sequences.length }
    })
  } finally {
    await input.return?.()
  }
}
