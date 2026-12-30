const assert = require('node:assert/strict')
const test = require('node:test')
const { summarize } = require('../windows/health.cjs')

const GiB = 2 ** 30
const minute = 60_000
const now = Date.parse('2026-12-29T12:00:00.000Z')
const iso = offset => new Date(now + offset).toISOString()

function report() {
  return {
    checked: iso(-minute),
    finished: iso(0),
    freeBytes: 6 * GiB,
    postgres: { state: 'verified', created: iso(-2 * minute) },
    modules: { state: 'verified', date: iso(-2 * minute), archiveDate: iso(-2 * minute),
      checked: iso(0), good: 1, bad: 0,
      counts: { work: 1, office: 1, club: 0, sheets: 0, steps: 0, space: 0, lab: 0, skills: 0,
        study: 0, exam: 0, family: 0, ledger: 0, inbox: 0, desk: 0 } },
  }
}

test('a fresh verification with enough space is healthy', () => {
  const { level, stale, space } = summarize(report(), now)
  assert.deepEqual({ level, stale, space }, { level: 'ok', stale: false, space: 'ok' })
})

test('a fresh verification can reuse old archives', () => {
  const data = report()
  data.postgres.created = data.modules.date = data.modules.archiveDate = iso(-7 * 24 * 60 * minute)
  const result = summarize(data, now)
  assert.equal(result.level, 'ok')
  assert.equal(result.stale, false)
})

for (const [freeBytes, space, level] of [
  [5 * GiB + 1, 'ok', 'ok'],
  [5 * GiB, 'low', 'warn'],
  [3 * GiB + 1, 'low', 'warn'],
  [3 * GiB, 'blocked', 'error'],
  [0, 'blocked', 'error'],
]) {
  test(`${freeBytes} free bytes is ${space}`, () => {
    const result = summarize({ ...report(), freeBytes }, now)
    assert.equal(result.space, space)
    assert.equal(result.level, level)
  })
}

test('a report expires only after 25 minutes', () => {
  const data = report()
  data.checked = data.finished = data.modules.checked = iso(-25 * minute)
  data.postgres.created = data.modules.date = data.modules.archiveDate = iso(-26 * minute)
  const current = summarize(data, now)
  assert.equal(current.level, 'ok')
  assert.equal(current.stale, false)
  const expired = summarize(data, now + 1)
  assert.equal(expired.level, 'error')
  assert.equal(expired.stale, true)
})

test('clock skew is tolerated up to five minutes ahead', () => {
  const data = report()
  data.checked = data.finished = data.modules.checked = iso(5 * minute)
  assert.equal(summarize(data, now).level, 'ok')
  assert.equal(summarize(data, now - 1).level, 'error')
})

test('invalid clock values and report timestamps are errors', () => {
  for (const clock of [NaN, Infinity, -Infinity]) {
    assert.equal(summarize(report(), clock).level, 'error', String(clock))
  }
  for (const field of ['checked', 'finished']) {
    assert.equal(summarize({ ...report(), [field]: 'invalid' }, now).level, 'error', field)
  }
})

for (const [store, state, level] of [
  ['postgres', 'checkpoint', 'ok'],
  ['postgres', 'failed', 'error'],
  ['modules', 'created', 'ok'],
  ['modules', 'waiting', 'warn'],
  ['modules', 'failed', 'error'],
  ['modules', 'degraded', 'error'],
]) {
  test(`${store} ${state} yields ${level}`, () => {
    const data = report()
    if (state === 'waiting' || state === 'failed') data[store] = { state }
    else data[store].state = state
    assert.equal(summarize(data, now).level, level)
  })
}

test('warnings cannot mask a failed database backup', () => {
  const data = report()
  data.freeBytes = 4 * GiB
  data.modules = { state: 'waiting' }
  data.postgres = { state: 'failed' }
  assert.equal(summarize(data, now).level, 'error')
})

test('missing free space is unknown and cannot be healthy', () => {
  const data = report()
  delete data.freeBytes
  const result = summarize(data, now)
  assert.equal(result.space, 'unknown')
  assert.ok(['warn', 'error'].includes(result.level))
})

test('malformed reports cannot be healthy', () => {
  const { postgres, modules } = report()
  for (const [name, data] of [
    ['no report', null],
    ['empty report', {}],
    ['invalid free space', { ...report(), freeBytes: 'invalid' }],
    ['missing database', { ...report(), postgres: null }],
    ['missing modules', { ...report(), modules: null }],
    ['unknown database state', { ...report(), postgres: { ...postgres, state: 'other' } }],
    ['unknown module state', { ...report(), modules: { ...modules, state: 'other' } }],
    ['invalid database date', { ...report(), postgres: { ...postgres, created: 'invalid' } }],
    ['invalid module date', { ...report(), modules: { ...modules, date: 'invalid' } }],
    ['invalid module counts', { ...report(), modules: { ...modules, counts: { work: -1, office: 1 } } }],
  ]) {
    assert.ok(['warn', 'error'].includes(summarize(data, now).level), name)
  }
})

test('missing archive evidence and stale module checks cannot show green', () => {
  for (const name of ['archiveDate', 'good', 'bad', 'checked']) {
    const data = report()
    delete data.modules[name]
    assert.equal(summarize(data, now).level, 'error', name)
  }
  const older = report()
  older.checked = iso(-30 * minute)
  older.modules.checked = iso(-26 * minute)
  older.modules.archiveDate = older.modules.date = iso(-27 * minute)
  assert.equal(summarize(older, now).modStale, true)
  const missing = report()
  delete missing.modules.counts.lab
  assert.equal(summarize(missing, now).level, 'error')
})
