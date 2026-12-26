import { createHash } from 'node:crypto'
import {
  chmodSync, closeSync, fstatSync, fsyncSync, linkSync, lstatSync, mkdtempSync, openSync, readFileSync,
  readSync, realpathSync, rmdirSync, unlinkSync, writeFileSync, writeSync
} from 'node:fs'
import { basename, dirname, join, parse, resolve } from 'node:path'
import { backup, DatabaseSync } from 'node:sqlite'
import { isDeepStrictEqual } from 'node:util'

const usage = 'node recovery.mjs <backup|restore-reset|restore> <source.sqlite> <new.sqlite>\n' +
  'Backup creates a matching .sqlite.json manifest. Keep the pair together.\n' +
  'restore-reset clears logins on the new copy. restore retains passwords as of the snapshot.'
// Pinned to server/001.sql and server/002.sql. Whitespace changes inside SQL require review too.
const schemaHashes = ["e70569e5767be112b85b202f2317e4fc37810352608ba4425abc78322f1f2ada","7f82f42e59d087fb8c014637868ce88d9b7a62b281a93c70b909034274adfe2e"]
const keys = {
  users: 'id', tasks: 'id', revisions: 'task_id,version', assignments: 'id',
  attempts: 'id', receipts: 'user_id,request_id', notebooks: 'user_id,section',
  sessions: 'digest', tickets: 'digest'
}
const auth = ['sessions', 'tickets']
const sidecars = ['-journal', '-wal', '-shm']
const sha = () => createHash('sha256')
const emptyHash = sha().digest('hex')

class Refusal extends Error {}
function requireSafe(condition, message) {
  if (!condition) throw new Refusal(message)
}

function localPath(value) {
  requireSafe(value && !/^(?:file:|:memory:)|[\\/]$|-(?:journal|wal|shm)$/i.test(value),
    'Use a local database filename, never a URI, directory or journal.')
  const path = resolve(value)
  if (process.platform === 'win32') {
    const parts = path.slice(parse(path).root.length).split('\\')
    requireSafe(!path.startsWith('\\\\') && parts.every(part =>
      !/:|[. ]$|^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(part)),
    'Use a regular local Windows path.')
  }
  return join(realpathSync(dirname(path)), basename(path))
}

function fresh(target) {
  for (const suffix of ['', '.json', ...sidecars]) {
    requireSafe(!lstatSync(target + suffix, { throwIfNoEntry: false }),
      'Destination, manifest or journal already exists. Choose a fresh name.')
  }
}

function checkSource(path, restoring) {
  const stat = lstatSync(path)
  requireSafe(stat.isFile() && stat.nlink === 1, 'Source must be a regular file with one name.')
  // The pilot uses rollback journals. Opening even a read-only WAL database can create sidecars.
  for (const suffix of restoring ? sidecars : ['-wal', '-shm']) {
    requireSafe(!lstatSync(path + suffix, { throwIfNoEntry: false }), 'Unexpected source journal.')
  }
  const fd = openSync(path, 'r')
  const header = Buffer.alloc(20)
  try { readSync(fd, header) } finally { closeSync(fd) }
  requireSafe(header.toString('latin1', 0, 16) === 'SQLite format 3\0' &&
    header[18] === 1 && header[19] === 1, 'Expected a SQLite rollback-journal database.')
}

function loadManifest(path) {
  const info = lstatSync(path, { throwIfNoEntry: false })
  requireSafe(info?.isFile() && info.size <= 16384, 'Missing or invalid backup manifest.')
  try { return JSON.parse(readFileSync(path, 'utf8')) }
  catch { throw new Refusal('Cannot read backup manifest.') }
}

function connect(path, readOnly) {
  const db = new DatabaseSync(path, { readOnly, timeout: 2500, enableForeignKeyConstraints: true })
  try {
    db.exec('PRAGMA trusted_schema=OFF; PRAGMA cell_size_check=ON; PRAGMA temp_store=MEMORY')
    if (readOnly) db.exec('PRAGMA query_only=ON; BEGIN')
    return db
  } catch (error) { db.close(); throw error }
}

function inspect(db) {
  const { user_version: version } = db.prepare('PRAGMA user_version').get()
  requireSafe(version === 1 || version === 2, 'Unsupported schema version.')
  const catalog = db.prepare('SELECT type,name,tbl_name,sql FROM sqlite_schema ORDER BY type,name')
    .all().map(({ type, name, tbl_name, sql }) => [type, name, tbl_name, sql?.replaceAll('\r\n', '\n') ?? null])
  requireSafe(sha().update(JSON.stringify(catalog)).digest('hex') === schemaHashes[version-1], 'Unexpected schema.')
  const integrity = db.prepare('PRAGMA integrity_check').all()
  requireSafe(integrity.length === 1 && integrity[0].integrity_check === 'ok', 'Integrity check failed.')
  requireSafe(!db.prepare('PRAGMA foreign_key_check').get(), 'Foreign key check failed.')
  requireSafe(db.prepare("SELECT 1 FROM users WHERE id=1 AND role='teacher'").get() &&
    db.prepare("SELECT 1 FROM users WHERE id=2 AND role='student'").get(), 'Invalid pilot identities.')

  const counts = {}, digests = {}
  for (const [table, order] of Object.entries(version===1 ? keys : {...keys, credentials:'user_id'})) {
    const rows = db.prepare('SELECT * FROM ' + table + ' ORDER BY ' + order)
    rows.setReturnArrays(true)
    const hash = sha()
    let count = 0
    for (const row of rows.iterate()) {
      hash.update(JSON.stringify(row)).update('\n')
      count++
    }
    counts[table] = count
    digests[table] = hash.digest('hex')
  }
  return { format: 1, version, counts, digests }
}

function compare(actual, expected) {
  requireSafe(isDeepStrictEqual(actual, expected), 'Counts or content differ from the snapshot manifest.')
}

function verifyFile(path, expected) {
  // On SQLite 3.54.1 a read-only open missed a violated CHECK in our fixture.
  // Open only the private stage writable, then prohibit writes on this connection.
  const db = connect(path, false)
  try {
    db.exec('PRAGMA query_only=ON; BEGIN')
    compare(inspect(db), expected)
  } finally { db.close() }
}

function invalidate(path, expected, reset) {
  const resetLogins=reset && expected.version===2
  const db = connect(path, false)
  try {
    db.exec('PRAGMA synchronous=EXTRA; PRAGMA secure_delete=ON; BEGIN IMMEDIATE')
    if(resetLogins)db.exec('DELETE FROM credentials')
    db.exec('DELETE FROM sessions; DELETE FROM tickets; COMMIT')
  } finally { db.close() } // SQLite rolls back an unfinished transaction on close.
  for (const table of resetLogins?[...auth,'credentials']:auth) {
    expected.counts[table] = 0
    expected.digests[table] = emptyHash
  }
}

function publish(stage, destination) {
  try { linkSync(stage, destination); return }
  catch (error) {
    if (!['EPERM', 'ENOSYS', 'ENOTSUP', 'EOPNOTSUPP'].includes(error.code)) throw error
  }
  // Restricted Windows accounts may not create hard links. Create once and write through
  // that descriptor. Flush the body before the header so interrupted copies are unusable.
  const input = openSync(stage, 'r')
  try {
    const output = openSync(destination, 'wx', 0o600)
    try {
      const buffer = Buffer.alloc(65536)
      function copy(offset, length) {
        const size = readSync(input, buffer, 0, length, offset)
        let written = 0
        while (written < size) {
          const n = writeSync(output, buffer, written, size - written, offset + written)
          requireSafe(n > 0, 'Incomplete write.')
          written += n
        }
        return size
      }
      const { size } = fstatSync(input)
      let offset = 100
      while (offset < size) {
        const n = copy(offset, Math.min(size - offset, buffer.length))
        requireSafe(n > 0, 'Incomplete copy.')
        offset += n
      }
      fsyncSync(output)
      requireSafe(copy(0, 100) === 100, 'Incomplete header.')
      fsyncSync(output)
    } finally { closeSync(output) }
  } finally { closeSync(input) }
}

async function recover(operation, from, to) {
  const restoring = operation === 'restore'||operation==='restore-reset'
  const source = localPath(from), target = localPath(to)
  fresh(target)
  checkSource(source, restoring)
  const manifest = restoring ? loadManifest(source + '.json') : null
  const dir = mkdtempSync(join(dirname(target), '.recovery-'))
  const file = join(dir, 'snapshot.sqlite'), metadata = file + '.json'
  try {
    const db = connect(source, true)
    let report
    try {
      // Hold a single read snapshot for both the audit and the online backup.
      report = inspect(db)
      if (restoring) compare(report, manifest)
      await backup(db, file)
    } finally { db.close() }
    chmodSync(file, 0o600)
    verifyFile(file, report)
    if (restoring) {
      invalidate(file, report, operation==='restore-reset')
      verifyFile(file, report)
    } else {
      writeFileSync(metadata, JSON.stringify(report) + '\n', { flag: 'wx', mode: 0o600, flush: true })
    }

    const fd = openSync(file, 'r+')
    try { fsyncSync(fd) } finally { closeSync(fd) }
    // The backup API overwrites existing files. Publish only closed, verified files.
    fresh(target)
    if (!restoring) publish(metadata, target + '.json')
    publish(file, target)
    return { operation, version: report.version, counts: report.counts }
  } finally {
    // Never remove a destination, including a competing publisher's file.
    for (const path of [file, metadata, ...sidecars.map(suffix => file + suffix)]) {
      try { unlinkSync(path) } catch (error) { if (error.code !== 'ENOENT') throw error }
    }
    rmdirSync(dir)
  }
}

const [operation, from, to, ...extra] = process.argv.slice(2)
if (operation === '--help') console.log(usage)
else if (!['backup', 'restore', 'restore-reset'].includes(operation) || !from || !to || extra.length) {
  console.error(usage)
  process.exitCode = 2
} else {
  try { console.log(JSON.stringify(await recover(operation, from, to))) }
  catch (error) {
    const busy = [5, 6].includes(error.errcode)
    const reason = busy ? 'Database busy. Retry later.' : error.code || 'I/O failure'
    console.error('Recovery stopped. ' + (error instanceof Refusal ? error.message : reason))
    process.exitCode = 1
  }
}
