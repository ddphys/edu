// Формат файла данных бланка (ege-данные.json) и слияние копий. Чистые функции.
//
// { app: 'ege-blank', version: 1, savedAt, students: { id: {...} }, exams: { id: {...} },
//   deleted: { 'exams/<id>': время }, conflicts: { 'exams/<id>': { at, keys, other } } }
//
// Служебные поля записи (в интерфейс не попадают):
//   _t  — время последнего изменения (мс)
//   _vv — { вкладка: время её последнего изменения } — по нему видно, знала ли одна копия о другой
//   _f  — { поле: время изменения }; у пробника баллы идут по номерам: 'scores.7'
//   _r  — когда человек последний раз разобрал конфликт по этой записи
// Записи без _vv (старые файлы) сливаются как раньше: побеждает более новая целиком.
//
// Слияние двух копий. Если одна копия видела другую (её _vv не меньше), берётся она.
// Если записи менялись независимо (две вкладки, два компьютера с одним файлом), они сливаются
// по полям: каждый балл берётся из той копии, где его меняли позже, так что разные номера
// от двух проверяющих сохраняются оба. Если одно и то же поле поменяли в обеих копиях по-разному,
// побеждает более позднее, а проигравшая копия кладётся в conflicts: человек видит обе и выбирает.
// Удалённое (deleted) не возвращается из старой копии.

export const APP = 'ege-blank'
export const KINDS = ['students', 'exams']

export const blank = () => ({ students: {}, exams: {}, deleted: {}, conflicts: {} })

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// Поля записи плоско: у пробника каждый балл — отдельное поле 'scores.N'
export function flat(kind, rec) {
  const out = {}
  for (const [k, v] of Object.entries(rec ?? {})) {
    if (k.startsWith('_')) continue
    if (kind === 'exams' && k === 'scores' && isObj(v)) for (const [n, x] of Object.entries(v)) out['scores.' + n] = x
    else out[k] = v
  }
  return out
}
function unflat(kind, fields) {
  const r = kind === 'exams' ? { scores: {} } : {}
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined) continue
    if (kind === 'exams' && k.startsWith('scores.')) r.scores[k.slice(7)] = v
    else r[k] = v
  }
  return r
}

// Новая версия записи rec (без служебных полей) поверх старой old: отмечает, какие поля изменились
export function stamp(kind, old, rec, now, writer) {
  const t = Math.max(now, ts(old) + 1)
  const a = flat(kind, old)
  const b = flat(kind, rec)
  const f = { ...(old?._f ?? {}) }
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!same(a[k], b[k])) f[k] = t
  const out = { ...unflat(kind, b), _t: t, _vv: { ...(old?._vv ?? {}), [writer]: t }, _f: f }
  if (old?._r) out._r = old._r
  return out
}

// x ≤ y: всё, что знает x, знает и y
function seen(x, y) {
  const a = x._vv ?? {}
  const b = y._vv ?? {}
  return Object.keys(a).every((w) => a[w] <= (b[w] ?? 0))
}

// Слить две версии одной записи. Возвращает { rec, conflict }.
export function mergeRecord(kind, x, y) {
  const xy = seen(x, y)
  const yx = seen(y, x)
  if (xy && yx) return { rec: ts(x) >= ts(y) ? x : y, conflict: null }
  if (xy) return { rec: y, conflict: null }
  if (yx) return { rec: x, conflict: null }

  // Независимые изменения. base — последнее, что видели обе копии.
  const vx = x._vv ?? {}
  const vy = y._vv ?? {}
  let base = 0
  for (const w of Object.keys(vx)) if (w in vy) base = Math.max(base, Math.min(vx[w], vy[w]))
  const fx = flat(kind, x)
  const fy = flat(kind, y)
  const tf = (r, k) => r._f?.[k] ?? 0
  const newer = ts(x) >= ts(y) ? x : y
  const fields = {}
  const f = {}
  const keys = []
  let xLost = 0
  for (const k of new Set([...Object.keys(fx), ...Object.keys(fy), ...Object.keys(x._f ?? {}), ...Object.keys(y._f ?? {})])) {
    const tx = tf(x, k)
    const ty = tf(y, k)
    const pick = tx > ty ? x : ty > tx ? y : newer
    fields[k] = (pick === x ? fx : fy)[k]
    if (tx || ty) f[k] = Math.max(tx, ty)
    if (tx > base && ty > base && !same(fx[k], fy[k])) {
      keys.push(k)
      if (pick !== x) xLost++
    }
  }
  const vv = { ...vx }
  for (const [w, t] of Object.entries(vy)) vv[w] = Math.max(vv[w] ?? 0, t)
  const rec = { ...unflat(kind, fields), _t: Math.max(ts(x), ts(y)), _vv: vv, _f: f }
  const r = Math.max(x._r ?? 0, y._r ?? 0)
  if (r) rec._r = r
  if (!keys.length) return { rec, conflict: null }
  const other = xLost ? x : y
  return { rec, conflict: { at: rec._t, keys: keys.sort(), other } }
}

// Привести что угодно к формату: лишнее отбрасывается, битые записи пропускаются
export function norm(o) {
  const r = blank()
  if (!o || typeof o !== 'object') return r
  for (const k of KINDS) {
    const s = o[k]
    if (s && typeof s === 'object') for (const id of Object.keys(s)) if (s[id] && typeof s[id] === 'object' && !Array.isArray(s[id])) r[k][id] = s[id]
  }
  if (o.deleted && typeof o.deleted === 'object')
    for (const k of Object.keys(o.deleted)) {
      const t = +o.deleted[k]
      if (t > 0) r.deleted[k] = t
    }
  if (isObj(o.conflicts))
    for (const [k, c] of Object.entries(o.conflicts))
      if (isObj(c) && +c.at > 0 && Array.isArray(c.keys) && isObj(c.other)) r.conflicts[k] = { at: +c.at, keys: c.keys.map(String), other: c.other }
  return r
}

// Похоже ли на файл бланка. Чужой или повреждённый JSON не перезаписываем.
export function isOurs(o) {
  return !!o && typeof o === 'object' && !Array.isArray(o) && (o.app === APP || (!!o.students && typeof o.students === 'object') || (!!o.exams && typeof o.exams === 'object'))
}

export const count = (s) => Object.keys(s.students).length + Object.keys(s.exams).length

const ts = (d) => (d && +d._t) || 0

// Слить две копии, ничего не потеряв
export function merge(a, b) {
  const r = blank()
  for (const dl of [a.deleted, b.deleted]) for (const k of Object.keys(dl)) if (!(r.deleted[k] >= dl[k])) r.deleted[k] = dl[k]
  for (const cs of [a.conflicts ?? {}, b.conflicts ?? {}]) for (const [k, c] of Object.entries(cs)) if (!(r.conflicts[k]?.at >= c.at)) r.conflicts[k] = c
  for (const c of KINDS) {
    const ids = new Set([...Object.keys(a[c]), ...Object.keys(b[c])])
    for (const id of ids) {
      const x = a[c][id], y = b[c][id]
      const { rec: d, conflict } = !x ? { rec: y, conflict: null } : !y ? { rec: x, conflict: null } : mergeRecord(c, x, y)
      const del = r.deleted[`${c}/${id}`]
      if (del && del >= ts(d)) continue
      r[c][id] = d
      if (conflict && !(r.conflicts[`${c}/${id}`]?.at >= conflict.at)) r.conflicts[`${c}/${id}`] = conflict
    }
  }
  // Конфликт снят, если запись удалена или человек уже выбрал версию после него
  for (const [k, cf] of Object.entries(r.conflicts)) {
    const [c, id] = k.split('/')
    const rec = r[c]?.[id]
    if (!rec || (rec._r ?? 0) >= cf.at) delete r.conflicts[k]
  }
  return r
}

export function serialize(s, now = new Date()) {
  return JSON.stringify({ app: APP, version: 1, savedAt: now.toISOString(), students: s.students, exams: s.exams, deleted: s.deleted, conflicts: s.conflicts ?? {} }, null, 1)
}

// Разобрать текст файла. Пустой файл — null, чужой — ошибка SyntaxError.
export function parseText(text) {
  if (!String(text ?? '').trim()) return null
  const o = JSON.parse(text)
  if (!isOurs(o)) throw new SyntaxError('not ege-blank')
  return norm(o)
}

const strip = (rec) => Object.fromEntries(Object.entries(rec).filter(([k]) => !k.startsWith('_')))

// Конфликты для интерфейса: по каждому полю — как сейчас и как в другой копии
export function conflictList(s) {
  return Object.entries(s.conflicts ?? {}).map(([k, c]) => {
    const [kind, id] = k.split('/')
    const now = flat(kind, s[kind][id])
    const other = flat(kind, c.other)
    return { kind, id, at: c.at, rows: c.keys.map((key) => ({ key, current: now[key], other: other[key] })) }
  })
}

// Записи в виде списков для интерфейса: id внутри записи, у пробника всегда есть scores
export function toLists(s) {
  const list = (c) =>
    Object.keys(s[c]).map((id) => {
      const o = { ...strip(s[c][id]), id }
      if (c === 'exams') o.scores = o.scores ?? {}
      return o
    })
  return { students: list('students'), exams: list('exams') }
}

// Транслитерация имени файла: браузеры и мессенджеры не везде дружат с кириллицей в имени
const TR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' }
export function asciiName(n) {
  return [...String(n)]
    .map((ch) => {
      const l = ch.toLowerCase()
      if (TR[l] === undefined) return ch
      const t = TR[l]
      return ch === l ? t : t.charAt(0).toUpperCase() + t.slice(1)
    })
    .join('')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-(?=\.)/g, '')
}
