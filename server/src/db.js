// PostgreSQL pool, transactions and migrations.
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'

// bigint ids fit into JavaScript numbers here
pg.types.setTypeParser(20, Number)

const MIGRATIONS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../migrations')

export function createDb(connectionString) {
  const pool = new pg.Pool({ connectionString, max: 10 })
  // A dropped idle connection (database restart) must not stop the process
  pool.on('error', (e) => console.error('database connection lost:', e.message))
  return pool
}

export async function tx(pool, fn) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await fn(client)
    await client.query('COMMIT')
    return result
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {})
    throw e
  } finally {
    client.release()
  }
}

// Applies migrations/NNN_*.sql that are not applied yet, in order, in one transaction.
// The lock lets two starting processes wait for each other.
export async function migrate(pool, log = console.log) {
  const files = (await fs.readdir(MIGRATIONS)).filter((f) => f.endsWith('.sql')).sort()
  await tx(pool, async (db) => {
    await db.query('SELECT pg_advisory_xact_lock(727274)')
    await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())')
    const done = new Set((await db.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name))
    for (const name of files) {
      if (done.has(name)) continue
      await db.query(await fs.readFile(path.join(MIGRATIONS, name), 'utf8'))
      await db.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name])
      log(`migration applied: ${name}`)
    }
  })
}
