'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {createHash, randomUUID} = require('node:crypto')
const {initialize, safe, vault} = require('./store.cjs')

// The original CLI touched the installed folders on import.
const script = fs.readFileSync(path.join(__dirname, 'collect.cjs'), 'utf8')
assert.match(script, /require\.main\s*===\s*module/)
assert.match(script, /(?:module\.exports\s*=\s*\{[^}]*\bcollect\b|exports\.collect\s*=)/)
const {collect} = require('./collect.cjs')

const start = Date.UTC(2026, 0, 1, 12)
const counts = {
  sheets: 0, steps: 0, space: 0, study: 0, exam: 0, skills: 0, club: 0,
  family: 0, ledger: 0, office: 1, inbox: 0, desk: 0, lab: 1, work: 2
}
function snapshot(version = 1, time = start) {
  const row = (id, actor, data) => ({id, actor, at: start, data})
  const rows = [
    row('office/public', 't1', {lessons: []}),
    row('work/public', 't1', {tasks: [{id: 'pressure'}]}),
    row('work/s1', 's1', {papers: {pressure: [{id: 'v' + version, written: 'private-canary'}]}}),
    row('_events/lab/s1/trial', 's1', {
      module: 'lab', studentId: 's1', id: 'trial', skill: 1, at: start, correct: true
    })
  ]
  const date = new Date(time).toISOString()
  const data = JSON.stringify({format: 1, date, rows})
  const sha256 = createHash('sha256').update(data).digest('hex')
  return {date, raw: Buffer.from(JSON.stringify({data, sha256}))}
}

function fixture(t) {
  const tmp = path.resolve(__dirname, '../tmp')
  fs.mkdirSync(tmp, {recursive: true, mode: 0o700})
  safe(tmp, true)
  const root = fs.mkdtempSync(path.join(tmp, 'collect-test-'))
  const marker = path.join(root, '.temporary')
  const id = randomUUID()
  fs.writeFileSync(marker, id, {flag: 'wx'})
  t.after(() => {
    safe(root, true)
    assert.equal(path.dirname(root), tmp)
    assert.equal(fs.readFileSync(marker, 'utf8'), id)
    for (const entry of fs.readdirSync(root, {recursive: true, withFileTypes: true})) {
      assert.ok(!entry.isSymbolicLink())
    }
    fs.rmSync(root, {recursive: true, maxRetries: 3})
  })
  const source = path.join(root, 'stage')
  const dir = path.join(root, 'vault')
  const archives = path.join(dir, 'archives')
  const current = path.join(source, 'current-' + id + '.json')
  const pointer = path.join(source, 'writer.txt')
  const status = path.join(source, 'status.json')
  fs.mkdirSync(source)
  fs.mkdirSync(dir)
  initialize(dir, source)
  const key = fs.readFileSync(path.join(dir, 'recovery.key'))
  const {channel} = JSON.parse(fs.readFileSync(path.join(source, 'channel.json')))
  const disk = {bsize: 4096, bavail: 1024 ** 2}
  t.mock.method(fs, 'statfsSync', target => {
    assert.equal(target, dir)
    return {...disk}
  })
  t.mock.timers.enable({apis: ['Date'], now: start + 60000})
  const log = t.mock.method(console, 'log', () => {})
  const error = t.mock.method(console, 'error', () => {})
  function stage(item = snapshot()) {
    fs.writeFileSync(pointer, id)
    fs.writeFileSync(current, item.raw)
    return item
  }
  function check(state) {
    t.mock.timers.tick(1)
    const report = collect(source, dir)
    const text = fs.readFileSync(status, 'utf8')
    assert.deepEqual(report, JSON.parse(text))
    assert.equal(report.state, state)
    assert.equal(report.freeBytes, disk.bavail * disk.bsize)
    assert.equal(report.checked, new Date().toISOString())
    assert.doesNotMatch(text, /private-canary|pressure|trial|s1|studentId|recovery\.key|DDMODULE|\.partial/)
    for (const token of [id, channel, key.toString('hex'), key.toString('base64')]) {
      assert.ok(!text.includes(token), 'private identifier or key in status')
    }
    assert.equal(log.mock.callCount() + error.mock.callCount(), 0)
    return report
  }
  const names = () => fs.readdirSync(archives).sort().reverse()
  const restore = name => vault(dir).restore(name).raw
  return {source, dir, archives, current, pointer, status, disk, stage, check, names, restore}
}

test('an initialized stage waits for its first snapshot without making an archive', t => {
  const f = fixture(t)
  f.check('waiting')
  assert.deepEqual(f.names(), [])
})

test('a writer pointing to a missing first snapshot fails before any archives exist', t => {
  const f = fixture(t)
  fs.writeFileSync(f.pointer, randomUUID())
  assert.equal(f.check('failed').reason, 'source')
  assert.deepEqual(f.names(), [])
})

test('only the selected writer is counted and same-day verification confirms the staged date', t => {
  const f = fixture(t)
  fs.writeFileSync(path.join(f.source, 'current.json'), 'invalid')
  fs.writeFileSync(path.join(f.source, 'current-' + randomUUID() + '.json'), 'invalid')
  const first = f.stage()
  const created = f.check('created')
  const next = f.stage(snapshot(1, start + 1))
  const verified = f.check('verified')
  for (const [report, item] of [[created, first], [verified, next]]) {
    assert.deepEqual([report.date, report.good, report.bad], [item.date, 1, 0])
    assert.equal(report.archiveDate, first.date)
    assert.deepEqual(report.counts, counts)
  }
  assert.equal(f.names().length, 1)
  assert.deepEqual(f.restore(f.names()[0]), first.raw)
})

test('a damaged newest copy leaves a readable fallback and keeps later checks degraded', t => {
  const f = fixture(t)
  const first = f.stage()
  f.check('created')
  const next = f.stage(snapshot(2, start + 1))
  f.check('created')
  const [broken, fallback] = f.names()
  fs.truncateSync(path.join(f.archives, broken), 8)
  assert.throws(() => f.restore(broken))
  assert.deepEqual(f.restore(fallback), first.raw)
  for (let i = 0; i < 2; i++) {
    const report = f.check('degraded')
    assert.deepEqual([report.date, report.good, report.bad], [next.date, 2, 1])
    assert.deepEqual(report.counts, counts)
    const [latest, ...older] = f.names()
    assert.deepEqual(older, [broken, fallback])
    assert.deepEqual(f.restore(fallback), first.raw)
    assert.deepEqual(f.restore(latest), next.raw)
  }
})

test('a revision arriving during publication cannot be confirmed until its own capture', t => {
  const f = fixture(t)
  const first = f.stage()
  const next = snapshot(2, start + 1)
  const rename = fs.renameSync
  const publish = t.mock.method(fs, 'renameSync', (from, to) => {
    rename(from, to)
    if (path.dirname(to) === f.archives) fs.writeFileSync(f.current, next.raw)
  })
  assert.equal(f.check('failed').reason, 'source')
  publish.mock.restore()
  assert.deepEqual(f.restore(f.names()[0]), first.raw)
  assert.equal(f.check('created').date, next.date)
  assert.deepEqual(f.restore(f.names()[0]), next.raw)
})

for (const [label, reason, damage] of [
  ['missing active file', 'source', f => fs.unlinkSync(f.current)],
  ['invalid JSON', 'check', f => fs.writeFileSync(f.current, 'private-canary')],
  ['malformed writer pointer', 'source', f => fs.writeFileSync(f.pointer, 'private-canary')]
]) {
  test(label + ' replaces stale success with failure and preserves the last good copy', t => {
    const f = fixture(t)
    const first = f.stage()
    f.check('created')
    const before = f.names()
    damage(f)
    assert.equal(f.check('failed').reason, reason)
    assert.deepEqual(f.names(), before)
    assert.deepEqual(f.restore(before[0]), first.raw)
  })
}

test('space failure preserves the staged update and old archive until a successful retry', t => {
  const f = fixture(t)
  const first = f.stage()
  f.check('created')
  const before = f.names()
  const next = f.stage(snapshot(2, start + 1))
  f.disk.bavail = 3 * 1024 ** 3 / f.disk.bsize
  assert.equal(f.check('failed').reason, 'space')
  assert.deepEqual(f.names(), before)
  assert.deepEqual(f.restore(before[0]), first.raw)
  assert.deepEqual(fs.readFileSync(f.current), next.raw)
  f.disk.bavail++
  const retry = f.check('created')
  assert.deepEqual([retry.date, retry.good, retry.bad], [next.date, 2, 0])
  assert.deepEqual(f.restore(f.names()[0]), next.raw)
})

test('denied status publication throws and leaves the previous report and copy intact', t => {
  const f = fixture(t)
  const first = f.stage()
  f.check('created')
  const previous = fs.readFileSync(f.status)
  const rename = fs.renameSync
  let denied = false
  t.mock.method(fs, 'renameSync', (from, to) => {
    if (to !== f.status) return rename(from, to)
    denied = true
    throw Object.assign(new Error('denied'), {code: 'EACCES'})
  })
  assert.throws(() => collect(f.source, f.dir))
  assert.ok(denied)
  assert.deepEqual(fs.readFileSync(f.status), previous)
  assert.deepEqual(f.restore(f.names()[0]), first.raw)
})
