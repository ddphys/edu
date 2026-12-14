// Бланк ЕГЭ: честное «сохранено» (D01) и две вкладки или два компьютера с одним файлом (D02)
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

// Файл данных в духе File System Access API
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

describe('D01: бланк не пишет «сохранено», если запись не прошла', () => {
  it('браузер отказал с самого начала: «не сохранилось» и подсказка скачать копию', async () => {
    const storage = memoryStorage()
    storage.broken = true
    const store = await open(storage)
    store.put('students', { id: 's', name: 'Ученик' })
    const snap = store.getSnapshot()
    expect(snap.status).toBe('err')
    expect(snap.notice.text).toMatch(/Скачай копию/)
    // Копию забрать можно: в ней есть то, что не записалось
    expect(JSON.parse(store.file.exportText()).students.s.name).toBe('Ученик')
  })

  it('отказ после первого успеха, затем повтор', async () => {
    const storage = memoryStorage()
    const store = await open(storage)
    store.put('students', { id: 's', name: 'Ученик' })
    expect(store.getSnapshot().status).toBe('ok')
    storage.broken = true
    store.put('exams', { id: 'e', studentId: 's', title: 'Пробник', scores: { 1: 1 } })
    expect(store.getSnapshot().status).toBe('err')
    storage.broken = false
    await store.retry()
    expect(store.getSnapshot().status).toBe('ok')
    expect(JSON.parse(storage.map.get(LS_KEY)).exams.e.scores).toEqual({ 1: 1 })
  })

  it('с файлом: браузер отказал, файл записан — «сохранено»; отказали оба — «не сохранилось»', async () => {
    const storage = memoryStorage()
    const handle = fakeFile()
    const store = await open(storage, { win: fileWin(handle), idb: noIdb })
    await store.file.create()
    expect(store.getSnapshot().file.state).toBe('ready')

    storage.broken = true
    store.put('students', { id: 's', name: 'Ученик' })
    expect(store.getSnapshot().status).toBe('saving')
    await store.flush()
    expect(store.getSnapshot().status).toBe('ok')
    expect(JSON.parse(handle.text).students.s.name).toBe('Ученик')

    handle.broken = true
    store.put('students', { id: 's', name: 'Ученик 2' })
    await store.flush()
    expect(store.getSnapshot().status).toBe('err')
    expect(store.getSnapshot().notice.text).toMatch(/ни в файл .*, ни в браузер/)
  })
})

describe('D02: две копии бланка не затирают друг друга', () => {
  async function twoTabs() {
    const storage = memoryStorage()
    const a = await open(storage, { writer: 'A' })
    a.put('students', { id: 's', name: 'Ученик' })
    a.put('exams', { id: 'e', studentId: 's', title: 'Пробник', scores: {} })
    // Вторая вкладка открыта после этого и сообщений от первой больше не получает
    const b = await open(storage, { writer: 'B' })
    return { storage, a, b }
  }

  it('разные номера одного пробника в двух вкладках сохраняются оба', async () => {
    const { storage, a, b } = await twoTabs()
    score(a, 3, 1)
    score(b, 7, 2)
    expect(JSON.parse(storage.map.get(LS_KEY)).exams.e.scores).toEqual({ 3: 1, 7: 2 })
    const fresh = await open(storage)
    expect(examOf(fresh).scores).toEqual({ 3: 1, 7: 2 })
    expect(fresh.getSnapshot().conflicts).toEqual([])
  })

  it('один номер по-разному: видны обе копии, выбор «другая» берёт её балл', async () => {
    const { storage, a, b } = await twoTabs()
    score(a, 5, 1)
    score(b, 5, 2)
    const fresh = await open(storage, { writer: 'C' })
    expect(examOf(fresh).scores[5]).toBe(2)
    expect(fresh.getSnapshot().conflicts).toEqual([{ kind: 'exams', id: 'e', at: expect.any(Number), rows: [{ key: 'scores.5', current: 2, other: 1 }] }])

    fresh.resolve('exams', 'e', 'other')
    expect(examOf(fresh).scores[5]).toBe(1)
    expect(fresh.getSnapshot().conflicts).toEqual([])
    // Разобранный конфликт не возвращается из копий, где он ещё лежит
    const again = await open(storage)
    expect(again.getSnapshot().conflicts).toEqual([])
    expect(examOf(again).scores[5]).toBe(1)
  })

  it('выбор «оставить» сохраняет текущую версию', async () => {
    const { storage, a, b } = await twoTabs()
    score(a, 5, 1)
    score(b, 5, 2)
    b.resolve('exams', 'e', 'keep')
    const fresh = await open(storage)
    expect(examOf(fresh).scores[5]).toBe(2)
    expect(fresh.getSnapshot().conflicts).toEqual([])
  })

  it('удаление в одной вкладке не воскрешается старым снимком другой', async () => {
    const { storage, a, b } = await twoTabs()
    a.remove('exams', 'e')
    b.put('students', { id: 's', name: 'Другое имя' })
    const fresh = await open(storage)
    expect(fresh.getSnapshot().exams).toEqual([])
    expect(fresh.getSnapshot().students[0].name).toBe('Другое имя')
  })

  it('два компьютера с одним файлом: баллы обоих остаются в файле', async () => {
    const handle = fakeFile()
    const a = await open(memoryStorage(), { win: fileWin(handle), idb: noIdb, writer: 'A' })
    await a.file.create()
    a.put('students', { id: 's', name: 'Ученик' })
    a.put('exams', { id: 'e', studentId: 's', title: 'Пробник', scores: {} })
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

describe('D02: слияние записей (data.js)', () => {
  const e0 = stamp('exams', null, { title: 'П', scores: { 1: 1 } }, 100, 'A')

  it('копия, видевшая другую, берётся целиком: снятый балл не возвращается', () => {
    const e1 = stamp('exams', e0, { title: 'П', scores: {} }, 200, 'A')
    const m = merge(norm({ exams: { e: e0 } }), norm({ exams: { e: e1 } }))
    expect(m.exams.e.scores).toEqual({})
    expect(m.conflicts).toEqual({})
  })

  it('независимые правки разных полей сливаются без конфликта', () => {
    const x = stamp('exams', e0, { title: 'Новое', scores: { 1: 1 } }, 200, 'A')
    const y = stamp('exams', e0, { title: 'П', scores: { 1: 0 } }, 300, 'B')
    const m = merge(norm({ exams: { e: x } }), norm({ exams: { e: y } }))
    expect(m.exams.e).toMatchObject({ title: 'Новое', scores: { 1: 0 } })
    expect(m.conflicts).toEqual({})
  })

  it('старые записи без _vv сливаются как раньше — по времени', () => {
    const m = merge(norm({ exams: { e: { title: 'старое', _t: 1 } } }), norm({ exams: { e: { title: 'новое', _t: 2 } } }))
    expect(m.exams.e.title).toBe('новое')
    expect(m.conflicts).toEqual({})
  })
})
