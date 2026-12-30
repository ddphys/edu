'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {createHash, randomUUID} = require('node:crypto')
const {initialize, safe, vault} = require('./store.cjs')

const start = Date.UTC(2026, 0, 1, 12)
const reserve = 3 * 1024 ** 3
const sha = data => createHash('sha256').update(data).digest('hex')

function snapshot(version, {study = false, time = start} = {}) {
  const rows = [
    {id: 'office/public', actor: 't1', at: start, data: {lessons: []}},
    {id: 'work/public', actor: 't1', at: start, data: {
      tasks: [{id: 'sample', title: 'Давление · Па ' + version}]
    }}
  ]
  if (study) rows.push({id: 'study/public', actor: 't1', at: start, data: {}})
  const data = JSON.stringify({format: 1, date: new Date(time).toISOString(), rows})
  return Buffer.from(JSON.stringify({data, sha256: sha(data)}, null, 2) + '\r\n')
}

// Include the writer, staged input, key, manifest, archives and any stray partials.
function inventory(root) {
  return fs.readdirSync(root, {recursive: true}).sort().map(name => {
    const file = path.join(root, name)
    return [name, fs.lstatSync(file).isFile() ? sha(fs.readFileSync(file)) : null]
  })
}

function fixture(t) {
  const tmp = path.resolve(__dirname, '../tmp')
  fs.mkdirSync(tmp, {recursive: true, mode: 0o700})
  safe(tmp, true)
  const root = fs.mkdtempSync(path.join(tmp, 'space-test-'))
  const id = randomUUID()
  const marker = path.join(root, '.temporary')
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

  const dir = path.join(root, 'vault')
  const source = path.join(root, 'stage')
  fs.mkdirSync(dir, {mode: 0o700})
  fs.mkdirSync(source, {mode: 0o700})
  initialize(dir, source)
  fs.writeFileSync(path.join(source, 'writer.txt'), id)
  const current = path.join(source, 'current-' + id + '.json')
  const disk = {bsize: 1, bavail: 4 * 1024 ** 3, bfree: 5 * 1024 ** 3}
  const statfs = t.mock.method(fs, 'statfsSync', target => {
    assert.equal(target, dir)
    return {...disk}
  })
  let now = start
  t.mock.method(Date, 'now', () => now)
  function capture(time = start) {
    now = time
    return vault(dir).capture(source)
  }
  return {root, dir, current, disk, statfs, capture}
}

test('first capture needs strictly more than 3 GiB plus the full staged byte length', t => {
  const {root, dir, current, disk, capture} = fixture(t)
  const raw = snapshot(1)
  fs.writeFileSync(current, raw)
  const before = inventory(root)
  const publish = t.mock.method(fs, 'renameSync')
  for (const bytes of [0, reserve + raw.length - 1, reserve + raw.length]) {
    disk.bavail = bytes
    assert.throws(() => capture(), {message: 'space'})
    assert.equal(publish.mock.callCount(), 0)
    assert.deepEqual(inventory(root), before)
  }
  disk.bavail = reserve + raw.length + 1
  const result = capture()
  assert.equal(result.status, 'created')
  assert.deepEqual(vault(dir).restore(result.name).raw, raw)
})

test('low space preserves all generations until the staged retry succeeds and rotates them', t => {
  const {root, dir, current, disk, capture} = fixture(t)
  disk.bsize = 4096
  disk.bavail = reserve / disk.bsize + 1
  const previous = []
  // The missing study row protects the oldest copy past the 12-generation limit.
  for (let i = 0; i < 13; i++) {
    const raw = snapshot(i, {study: i === 0})
    fs.writeFileSync(current, raw)
    const result = capture(start + i)
    assert.equal(result.status, 'created')
    previous.push({name: result.name, raw})
  }
  const pending = snapshot(13, {study: true})
  fs.writeFileSync(current, pending)
  const before = inventory(root)
  disk.bavail--
  assert.throws(() => capture(start + 13), {message: 'space'})
  assert.deepEqual(inventory(root), before)
  const reopened = vault(dir)
  for (const {name, raw} of previous) assert.deepEqual(reopened.restore(name).raw, raw)

  disk.bavail++
  const retry = capture(start + 14)
  assert.equal(retry.status, 'created')
  assert.deepEqual(reopened.restore(retry.name).raw, pending)
  const expected = [...previous.slice(2).map(item => item.name), retry.name]
  assert.deepEqual(fs.readdirSync(path.join(dir, 'archives')).sort(), expected.sort())
})

test('with no available space identical rows still verify on the same UTC day', t => {
  const {root, dir, current, disk, statfs, capture} = fixture(t)
  const raw = snapshot(1)
  fs.writeFileSync(current, raw)
  const first = capture()
  assert.equal(first.status, 'created')
  fs.writeFileSync(current, snapshot(1, {time: start + 1}))
  const before = inventory(root)
  disk.bavail = 0
  statfs.mock.resetCalls()
  const duplicate = capture(start + 1)
  assert.equal(duplicate.status, 'verified')
  assert.equal(duplicate.name, first.name)
  assert.equal(statfs.mock.callCount(), 0)
  assert.throws(() => capture(start + 86400000), {message: 'space'})
  assert.deepEqual(inventory(root), before)
  assert.deepEqual(vault(dir).restore(first.name).raw, raw)
})
