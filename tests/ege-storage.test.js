// EGE form save status (D01) and concurrent tabs or computers sharing a file (D02)
import { describe, expect, it } from 'vitest'
import { merge, norm, stamp } from '../src/ege/data.js'
import { LS_KEY, createLocalEgeStore } from '../src/ege/store.js'

function memoryStorage() {
  const m = new Map()
  const s = {
    broken: false,
    map: m,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => {
      if (s.broken) throw new DOMException('full', 'QuotaExceededError')
      m.set(k, String(v))
    },
  }
  return s
}

// Mock data file with a File System Access API interface
function fakeFile(text = '') {
  const f = {
    name: 'ege.json',
    text,
    broken: false,
    getFile: async () => ({ text: async () => f.text }),
    createWritable: async () => {
      if (f.broken) throw new Error('disk')
      let buf = ''
      return { write: async (t) => void (buf += t), close: async () => void (f.text = buf) }
    },
  }
  return f
}
const fileWin = (handle) => ({ showSaveFilePicker: async () => handle, showOpenFilePicker: async () => [handle] })
const noIdb = { get: async () => null, put: async () => {} }

let clock = 1_000
const tick = () => (clock += 10)

async function open(storage, opts = {}) {
  const store = createLocalEgeStore({ storage, win: null, now: tick, ...opts })
  await store.ready
  return store
}
const examOf = (store, id = 'e') => store.getSnapshot().exams.find((e) => e.id === id)
const score = (store, n, v, id = 'e') => {
  const e = examOf(store, id)
  store.put('exams', { ...e, scores: { ...e.scores, [n]: v } })
}

describe('D01 save status reflects actual writes', () => {
  it('shows failure and suggests downloading a copy when browser storage fails from the start', async () => {
    const storage = memoryStorage()
    storage.broken = true
    const store = await open(storage)
    store.put('students', { id: 's', name: 'Student μ' })
    const snap = store.getSnapshot()
    expect(snap.status).toBe('err')
    expect(snap.notice.text).toMatch(/Скачай копию/)
    // The exported copy includes unsaved data.
    expect(JSON.parse(store.file.exportText()).students.s.name).toBe('Student μ')
  })

  it('retries after a successful write followed by a failure', async () => {
    const storage = memoryStorage()
    const store = await open(storage)
    store.put('students', { id: 's', name: 'Student' })
    expect(store.getSnapshot().status).toBe('ok')
    storage.broken = true
    store.put('exams', { id: 'e', studentId: 's', title: 'Mock exam', scores: { 1: 1 } })
    expect(store.getSnapshot().status).toBe('err')
    storage.broken = false
    await store.retry()
    expect(store.getSnapshot().status).toBe('ok')
    expect(JSON.parse(storage.map.get(LS_KEY)).exams.e.scores).toEqual({ 1: 1 })
  })

  it('reports success if the file saves despite browser failure and failure if both writes fail', async () => {
    const storage = memoryStorage()
    const handle = fakeFile()
    const store = await open(storage, { win: fileWin(handle), idb: noIdb })
    await store.file.create()
    expect(store.getSnapshot().file.state).toBe('ready')

    storage.broken = true
    store.put('students', { id: 's', name: 'Student μ' })
    expect(store.getSnapshot().status).toBe('saving')
    await store.flush()
    expect(store.getSnapshot().status).toBe('ok')
    expect(JSON.parse(handle.text).students.s.name).toBe('Student μ')

    handle.broken = true
    store.put('students', { id: 's', name: 'Student 2' })
    await store.flush()
    expect(store.getSnapshot().status).toBe('err')
    expect(store.getSnapshot().notice.text).toMatch(/ни в файл .*, ни в браузер/)
  })
})

describe('D02 concurrent forms preserve both copies of independent changes', () => {
  async function twoTabs() {
    const storage = memoryStorage()
    const a = await open(storage, { writer: 'A' })
    a.put('students', { id: 's', name: 'Student' })
    a.put('exams', { id: 'e', studentId: 's', title: 'Mock exam', scores: {} })
    // The second tab opens later and receives no further messages from the first.
    const b = await open(storage, { writer: 'B' })
    return { storage, a, b }
  }

  it('keeps scores for different problems in the same exam across tabs', async () => {
    const { storage, a, b } = await twoTabs()
    score(a, 3, 1)
    score(b, 7, 2)
    expect(JSON.parse(storage.map.get(LS_KEY)).exams.e.scores).toEqual({ 3: 1, 7: 2 })
    const fresh = await open(storage)
    expect(examOf(fresh).scores).toEqual({ 3: 1, 7: 2 })
    expect(fresh.getSnapshot().conflicts).toEqual([])
  })

  it('shows both conflicting scores and applies the other score on request', async () => {
    const { storage, a, b } = await twoTabs()
    score(a, 5, 1)
    score(b, 5, 2)
    const fresh = await open(storage, { writer: 'C' })
    expect(examOf(fresh).scores[5]).toBe(2)
    expect(fresh.getSnapshot().conflicts).toEqual([{ kind: 'exams', id: 'e', at: expect.any(Number), rows: [{ key: 'scores.5', current: 2, other: 1 }] }])

    fresh.resolve('exams', 'e', 'other')
    expect(examOf(fresh).scores[5]).toBe(1)
    expect(fresh.getSnapshot().conflicts).toEqual([])
    // Older copies cannot reopen a resolved conflict.
    const again = await open(storage)
    expect(again.getSnapshot().conflicts).toEqual([])
    expect(examOf(again).scores[5]).toBe(1)
  })

  it('keeps the current version when selected', async () => {
    const { storage, a, b } = await twoTabs()
    score(a, 5, 1)
    score(b, 5, 2)
    b.resolve('exams', 'e', 'keep')
    const fresh = await open(storage)
    expect(examOf(fresh).scores[5]).toBe(2)
    expect(fresh.getSnapshot().conflicts).toEqual([])
  })

  it('ignores stale snapshots from another tab after deletion', async () => {
    const { storage, a, b } = await twoTabs()
    a.remove('exams', 'e')
    b.put('students', { id: 's', name: 'Different name μ' })
    const fresh = await open(storage)
    expect(fresh.getSnapshot().exams).toEqual([])
    expect(fresh.getSnapshot().students[0].name).toBe('Different name μ')
  })

  it('saves scores from both computers to the same file', async () => {
    const handle = fakeFile()
    const a = await open(memoryStorage(), { win: fileWin(handle), idb: noIdb, writer: 'A' })
    await a.file.create()
    a.put('students', { id: 's', name: 'Student' })
    a.put('exams', { id: 'e', studentId: 's', title: 'Mock exam', scores: {} })
    await a.flush()
    const b = await open(memoryStorage(), { win: fileWin(handle), idb: noIdb, writer: 'B' })
    await b.file.open()
    score(a, 1, 1)
    score(b, 2, 1)
    await b.flush()
    await a.flush()
    expect(JSON.parse(handle.text).exams.e.scores).toEqual({ 1: 1, 2: 1 })
  })
})

describe('D02 record merging (data.js)', () => {
  const e0 = stamp('exams', null, { title: 'M', scores: { 1: 1 } }, 100, 'A')

  it('uses the complete newer copy if it saw the other one, preserving score removal', () => {
    const e1 = stamp('exams', e0, { title: 'M', scores: {} }, 200, 'A')
    const m = merge(norm({ exams: { e: e0 } }), norm({ exams: { e: e1 } }))
    expect(m.exams.e.scores).toEqual({})
    expect(m.conflicts).toEqual({})
  })

  it('merges independent edits to different fields without conflicts', () => {
    const x = stamp('exams', e0, { title: 'New', scores: { 1: 1 } }, 200, 'A')
    const y = stamp('exams', e0, { title: 'M', scores: { 1: 0 } }, 300, 'B')
    const m = merge(norm({ exams: { e: x } }), norm({ exams: { e: y } }))
    expect(m.exams.e).toMatchObject({ title: 'New', scores: { 1: 0 } })
    expect(m.conflicts).toEqual({})
  })

  it('merges legacy records without _vv by timestamp', () => {
    const m = merge(norm({ exams: { e: { title: 'old', _t: 1 } } }), norm({ exams: { e: { title: 'new', _t: 2 } } }))
    expect(m.exams.e.title).toBe('new')
    expect(m.conflicts).toEqual({})
  })
})
