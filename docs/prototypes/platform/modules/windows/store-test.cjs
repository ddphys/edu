'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {createHash} = require('node:crypto')
const {initialize, vault, exportCopy} = require('./store.cjs')

const start = Date.UTC(2026, 0, 1, 12)
const day = 86400000

function rows(version = 0) {
  return [
    {id: 'office/public', actor: 't1', at: start, data: {lessons: [], slots: []}},
    {id: 'work/public', actor: 't1', at: start, data: {
      tasks: [{id: 'test', title: 'Скорость · м/с ' + version, group: 'g1'}]
    }}
  ]
}

function snapshot(records = rows(), time = start) {
  const data = JSON.stringify({format: 1, date: new Date(time).toISOString(), rows: records})
  const sha256 = createHash('sha256').update(data).digest('hex')
  // Preserve whitespace as well as non-ASCII text through restore and export.
  return Buffer.from(JSON.stringify({data, sha256}, null, 2) + '\r\n')
}

function fixture(t) {
  const tmp = path.resolve(__dirname, '../tmp')
  fs.mkdirSync(tmp, {recursive: true, mode: 0o700})
  assert.equal(path.relative(tmp, fs.realpathSync.native(tmp)), '')
  const root = fs.mkdtempSync(path.join(tmp, 'store-test-'))
  t.after(() => {
    assert.equal(path.dirname(fs.realpathSync.native(root)), fs.realpathSync.native(tmp))
    fs.rmSync(root, {recursive: true, maxRetries: 3})
  })
  const dir = path.join(root, 'vault')
  const source = path.join(root, 'source')
  const current = path.join(source, 'current.json')
  const archives = path.join(dir, 'archives')
  fs.mkdirSync(dir, {mode: 0o700})
  fs.mkdirSync(source, {mode: 0o700})
  initialize(dir, source)
  const store = vault(dir)
  let now = start
  t.mock.method(Date, 'now', () => now)
  function save(raw, time = start) {
    now = time
    fs.writeFileSync(current, raw)
    return store.capture(source)
  }
  const names = () => fs.readdirSync(archives).sort().reverse()
  return {dir, source, current, archives, store, save, names}
}

test('a reopened vault restores and exports the exact original bytes', t => {
  const {dir, source, current, store, save} = fixture(t)
  assert.equal(store.capture(source).status, 'waiting')
  const raw = snapshot()
  const {status, name} = save(raw)
  assert.equal(status, 'created')
  fs.unlinkSync(current)
  assert.throws(() => store.capture(source), /missing/)
  const item = vault(dir).restore(name)
  assert.equal(item.rows, 2)
  assert.equal(item.date, new Date(start).toISOString())
  assert.deepEqual(item.raw, raw)
  const file = exportCopy(dir, name)
  assert.equal(path.dirname(file), dir)
  assert.deepEqual(fs.readFileSync(file), raw)
  assert.equal(fs.existsSync(current), false)
})

test('equal rows deduplicate within one UTC day even if the snapshot date changes', t => {
  const {save, names, store} = fixture(t)
  const midnight = start + day / 2
  const raw = snapshot(rows(), midnight - 2)
  const first = save(raw, midnight - 2)
  const next = snapshot(rows(), midnight - 1)
  const duplicate = save(next, midnight - 1)
  assert.equal(duplicate.status, 'verified')
  assert.equal(duplicate.name, first.name)
  assert.deepEqual(names(), [first.name])
  assert.deepEqual(store.restore(first.name).raw, raw)
  const tomorrow = save(next, midnight)
  assert.equal(tomorrow.status, 'created')
  assert.deepEqual(names(), [tomorrow.name, first.name])
  assert.deepEqual(store.restore(tomorrow.name).raw, next)
})

test('a mismatched key blocks reopening and export without changing the archive', t => {
  const {dir, save, archives} = fixture(t)
  const {name} = save(snapshot())
  const file = path.join(archives, name)
  const original = fs.readFileSync(file)
  fs.writeFileSync(path.join(dir, 'recovery.key'), Buffer.alloc(32, 42))
  assert.throws(() => vault(dir), /key/)
  assert.throws(() => exportCopy(dir, name), /key/)
  assert.deepEqual(fs.readFileSync(file), original)
})

test('damaged input, duplicate record IDs and a wrong channel preserve the good copy', t => {
  const {save, names, source, store} = fixture(t)
  const raw = snapshot()
  const {name} = save(raw)
  const bad = JSON.parse(raw)
  bad.data = bad.data.replace('Скорость', 'Расстояние')
  assert.throws(() => save(raw.subarray(0, 20)), SyntaxError)
  assert.throws(() => save(JSON.stringify(bad)), /checksum/)
  assert.throws(() => save(snapshot(rows().slice(1))), /incomplete/)
  const repeated = rows()
  assert.throws(() => save(snapshot([...repeated, repeated[0]])), /invalid/)
  fs.writeFileSync(path.join(source, 'channel.json'),
    JSON.stringify({format: 'DDPHYS-Windows-1', channel: 'other'}))
  assert.throws(() => save(snapshot(rows(1))), /channel/)
  assert.deepEqual(names(), [name])
  assert.deepEqual(store.restore(name).raw, raw)
})

test('a truncated newest archive leaves a usable fallback and suspends pruning', t => {
  const {dir, save, archives, names} = fixture(t)
  const versions = []
  for (let i = 0; i < 12; i++) {
    const raw = snapshot(rows(i))
    versions.push({raw, name: save(raw, start + i).name})
  }
  const latest = versions.at(-1)
  const previous = versions.at(-2)
  const file = path.join(archives, latest.name)
  fs.truncateSync(file, fs.statSync(file).size - 8)
  const store = vault(dir)
  const list = store.inspect()
  assert.deepEqual(list[0], {name: latest.name, ok: false})
  assert.throws(() => store.restore(latest.name))
  assert.throws(() => exportCopy(dir, latest.name))
  const fallback = list.find(item => item.ok)
  assert.equal(fallback.name, previous.name)
  assert.deepEqual(fs.readFileSync(exportCopy(dir, fallback.name)), previous.raw)
  const before = names()
  const fresh = save(latest.raw, start + 12)
  assert.equal(fresh.status, 'degraded')
  assert.deepEqual(store.restore(fresh.name).raw, latest.raw)
  assert.equal(save(latest.raw, start + 13).status, 'degraded')
  assert.deepEqual(names(), [fresh.name, ...before])
})

for (const failure of ['source changed', 'new archive truncated']) {
  test('rotation preserves earlier copies when ' + failure + ' during verification', t => {
    const {save, store, source, current, archives, names} = fixture(t)
    for (let i = 0; i < 12; i++) save(snapshot(rows(i)), start + i)
    const prior = names()
    fs.writeFileSync(current, snapshot(rows(12)))
    const rename = fs.renameSync
    const publish = t.mock.method(fs, 'renameSync', (from, to) => {
      rename(from, to)
      if (path.dirname(to) !== archives) return
      if (failure === 'source changed') fs.writeFileSync(current, snapshot(rows(13)))
      else {
        const read = fs.readFileSync
        const once = t.mock.method(fs, 'readFileSync', (file, ...args) => {
          const raw = read(file, ...args)
          if (file === to) {
            once.mock.restore()
            fs.truncateSync(to, 16)
          }
          return raw
        })
      }
    })
    assert.throws(() => store.capture(source, {report: true}), failure === 'source changed' ? /changed-writer/ : /verify/)
    publish.mock.restore()
    assert.deepEqual(names().filter(n => prior.includes(n)), prior)
    assert.deepEqual(store.restore(prior.at(-1)).raw, snapshot(rows(0)))
  })
}

test('retention keeps 12 recent versions plus the latest on each of six prior days', t => {
  const {save, names, store} = fixture(t)
  const expected = []
  for (let d = 0; d < 8; d++) {
    const time = start + d * day
    save(snapshot(rows(2 * d), time), time)
    const last = save(snapshot(rows(2 * d + 1), time + 1), time + 1)
    if (d >= 2) expected.unshift(last.name)
  }
  for (let i = 0; i < 14; i++) {
    const time = start + 8 * day + i
    const recent = save(snapshot(rows(16 + i), time), time)
    if (i >= 2) expected.unshift(recent.name)
  }
  assert.deepEqual(names(), expected)
  assert.ok(store.inspect().every(item => item.ok))
})
