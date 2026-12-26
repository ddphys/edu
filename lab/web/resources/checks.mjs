import test from 'node:test'
import assert from 'node:assert/strict'
import { mount } from './index.mjs'
import { library, byId, findSources, reviewed } from './library.mjs'
import { goals, checkAnswer } from './practice.mjs'
import { createBookmarks, localDay } from './bookmarks.mjs'

test('the catalogue contains 20 distinct publisher links, with no tracking or embeds', () => {
  assert.equal(byId.size, 20)
  assert.equal(new Set(library.map(x => x.url)).size, library.length)
  assert.equal(reviewed, '2026-12-27')
  const hosts = { fipi: ['doc.fipi.ru', 'fipi.ru'], fox: ['foxford.ru'], oak: ['www.thenational.academy'] }
  for (const x of library) {
    const url = new URL(x.url)
    assert.equal(url.protocol, 'https:')
    assert.ok(hosts[x.provider].includes(url.host))
    assert.equal(url.search + url.hash + url.username + url.password, '')
    assert.ok(x.title && x.action && x.format && x.topic)
    if (x.provider !== 'fipi') assert.equal(x.year, '')
    if (x.format === 'PDF') assert.equal(x.year, '2026')
  }
  assert.deepEqual(findSources({ query: '2027' }).map(x => x.id), ['demo'])
  assert.equal(byId.get('bank').host, 'fipi.ru')
})

test('each goal has a Russian revision guide and explanation and an optional English lesson', () => {
  for (const { topic } of goals) {
    for (const [prefix, provider, lang] of [['fi-', 'fipi', 'ru'], ['ru-', 'fox', 'ru'], ['en-', 'oak', 'en']]) {
      const row = byId.get(prefix + topic)
      assert.deepEqual([row.topic, row.provider, row.language], [topic, provider, lang])
    }
  }
})

test('word, topic, provider, language and bookmarks intersect without fallback', () => {
  const match = { query: ' OAK  график ', language: 'en', topic: 'motion', provider: 'oak' }
  assert.deepEqual(findSources(match).map(x => x.id), ['en-motion'])
  assert.equal(findSources(match, {}).length, 0)
  assert.equal(findSources(match, { 'en-motion': reviewed }).length, 1)
  assert.equal(findSources({ ...match, language: 'ru' }).length, 0)
  assert.equal(findSources({ query: 'ОМА закон', provider: 'fox' })[0].id, 'ru-circuit')
  assert.equal(findSources({ query: 'развернутых' })[0].id, 'answers')
  assert.equal(findSources({ query: 'absent' }).length, 0)
  assert.equal(findSources().length, library.length)
})

test('offline tasks use the stated interval, units and decimal notation', () => {
  const answers = [(3 - 9) / (6 - 2), (3 + 9) / 2 * 4, 120 * 360 / 300,
    6 / 4 + 6 / 12, 10 * 30 / (30 - 10), 64 / 2 ** (15 / 5)]
  assert.deepEqual(goals.map(x => x.value), answers)
  goals.forEach((g, i) => assert.equal(checkAnswer(g, String(answers[i])), 'right'))
  assert.equal(checkAnswer(goals[0], ' −1,50 '), 'right')
  assert.equal(checkAnswer(goals[0], '1,5'), 'wrong')
  for (const input of ['', 'NaN', '0x1', 'Infinity', '1,', '1,3.2', '1e3', '-1.5 m/s']) {
    assert.equal(checkAnswer(goals[0], input), 'invalid')
  }
})

function fixture({ load = async () => ({}), save = async () => {} } = {}) {
  const controller = new AbortController()
  const state = { controller }
  state.store = createBookmarks({ load, save, signal: controller.signal }, (phase, marks) => {
    Object.assign(state, { phase, marks })
  })
  return state
}

test('date is local and only current account bookmarks are saved and restored', async () => {
  assert.equal(localDay(new Date(2026, 0, 3, 0, 5)), '2026-01-03')
  let record = {}
  const ctx = { save: async data => { record = structuredClone(data) }, load: async () => record }
  const first = fixture(ctx)
  await first.store.reload()
  await first.store.toggle('bank')
  await first.store.toggle('unknown')
  assert.deepEqual(record, { version: 1, bookmarks: { bank: localDay() } })
  const second = fixture(ctx)
  await second.store.reload()
  assert.deepEqual(second.marks, first.marks)
  const other = fixture()
  await other.store.reload()
  assert.deepEqual(other.marks, {})
  await second.store.toggle('bank')
  assert.deepEqual(record.bookmarks, {})
})

test('rapid edits serialize and coalesce without mutating in-flight snapshots', async () => {
  const gate = Promise.withResolvers()
  const writes = []
  const f = fixture({ save: data => { writes.push(data.bookmarks); return gate.promise } })
  await f.store.reload()
  const done = f.store.toggle('demo')
  f.store.toggle('bank')
  f.store.toggle('demo')
  await f.store.reload()
  assert.equal(f.phase, 'saving')
  assert.deepEqual(writes.map(Object.keys), [['demo']])
  gate.resolve()
  await done
  assert.deepEqual(writes.map(Object.keys), [['demo'], ['bank']])
  assert.equal(f.phase, 'ready')
})

test('a failed save preserves pending marks until explicit retry', async () => {
  let tries = 0
  const f = fixture({ save: async () => { if (!tries++) throw Error() } })
  await f.store.reload()
  await f.store.toggle('demo')
  assert.equal(f.phase, 'unsaved')
  await f.store.toggle('bank')
  assert.deepEqual(Object.keys(f.marks), ['demo'])
  await f.store.retry()
  assert.equal(tries, 2)
  assert.equal(f.phase, 'ready')
})

test('409 blocks retry and changes until reload replaces the stale state', async () => {
  let remote = {}, attempts = 0
  const f = fixture({ load: async () => remote, save: async () => {
    attempts++
    throw Object.assign(Error(), { status: 409 })
  } })
  await f.store.reload()
  await f.store.toggle('demo')
  assert.equal(f.phase, 'conflict')
  await f.store.retry()
  await f.store.toggle('bank')
  assert.equal(attempts, 1)
  remote = { version: 1, bookmarks: { paper: reviewed } }
  await f.store.reload()
  assert.deepEqual(f.marks, remote.bookmarks)
})

test('failed or malformed loads cannot overwrite existing data', async () => {
  for (const data of [null, { version: 2 }, { version: 1, bookmarks: { bank: '2026-02-31' } }]) {
    let writes = 0
    const f = fixture({ load: async () => { if (!data) throw Error(); return data }, save: () => writes++ })
    await f.store.reload()
    await f.store.toggle('bank')
    assert.equal(f.phase, 'unavailable')
    assert.equal(writes, 0)
  }
})

test('abort and disposal suppress late notifications and pending writes', async () => {
  await mount(null, { signal: AbortSignal.abort() })
  const gate = Promise.withResolvers()
  let writes = 0
  const f = fixture({ save: () => { writes++; return gate.promise } })
  await f.store.reload()
  const done = f.store.toggle('bank')
  f.store.toggle('demo')
  f.controller.abort()
  gate.resolve()
  await done
  assert.equal(writes, 1)
  assert.equal(f.phase, 'saving')
  const other = fixture()
  const loading = other.store.reload()
  other.store.dispose()
  await loading
  assert.equal(other.phase, 'loading')
})
