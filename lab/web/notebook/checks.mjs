import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_BYTES, blankPage, exportText, hasText, jsonBytes, labels, otherModeHasText,
  pageTitle, readBook, remember, removePage, results
} from './model.mjs'
import { createWriter } from './writer.mjs'
import { mount } from './index.mjs'

test('empty pages do not accumulate, clearing text does not implicitly delete a page', () => {
  const book = readBook({})
  const page = blankPage()
  page.title = '  '
  assert.equal(remember(book, page), false)
  assert.equal(book.pages.length, 0)
  page.law = 'F = ma'
  assert.equal(remember(book, page), true)
  assert.equal(pageTitle(page), 'F = ma')
  page.law = ''
  remember(book, page)
  assert.equal(hasText(page), false)
  assert.equal(book.pages.length, 1)
  assert.deepEqual(removePage(book, page), blankPage())
  assert.equal(book.pages.length, 0)
})

test('recover both modes and the latest draft independently of pins', () => {
  const book = readBook({})
  const pinned = { ...blankPage(), title: 'Review', pinned: true, draft: false }
  const page = { ...blankPage(), given: 'a = 1,5 m/s²', find: 'F', law: 'F = ma', check: 'N' }
  remember(book, pinned, 1)
  remember(book, page, 2)
  assert.equal(otherModeHasText(page, 'steps'), false)
  page.mode = 'free'
  page.free = 'First line\nsecond'
  remember(book, page, 3)
  const copy = readBook(JSON.parse(JSON.stringify(book)))
  assert.deepEqual(copy.pages, [page, pinned])
  assert.equal(pageTitle(copy.pages[0]), 'First line')
  for (const mode of ['steps', 'free']) assert.ok(otherModeHasText(copy.pages[0], mode))
  assert.deepEqual(results(copy.pages).map(r => r.page), [pinned, page])
  assert.deepEqual(copy.pages[0], page)
  copy.pages[1].pinned = false
  assert.equal(results(copy.pages)[0].page, copy.pages[0])
  assert.equal(pinned.pinned, true)
  assert.equal(removePage(copy, copy.pages[0]), copy.pages[0])
})

test('search finds the field across modes, case, decimal separators, whitespace and Cyrillic variants', () => {
  const page = {
    ...blankPage(), title: 'Mass', given: '1,5   kg', find: 'Force', law: 'F = ma',
    check: '\u0401', free: 'Inertial\nframe [*]'
  }
  for (const [q, key] of [
    ['mass', 'title'], ['1.5 kg', 'given'], ['force', 'find'], ['f = MA', 'law'],
    ['\u0435', 'check'], ['INERTIAL frame', 'free'], ['[*]', 'free']
  ]) assert.equal(results([page], q)[0].key, key)
  assert.equal(results([page], 'absent').length, 0)
  assert.equal(results([page], '   ').length, 1)
})

test('plain text exports both modes, literal markup and line breaks without hidden metadata', () => {
  const page = {
    ...blankPage('free'), title: '<title>', given: '1,5 kg', find: 'a = ?', law: 'ΣF = ma',
    check: 'm/s²', free: 'Δv\r\nt = 2 s\n<img>\0\ud800'
  }
  const text = exportText([page, { ...blankPage(), title: 'Next' }])
  assert.match(text, /^1\. <title>\r\n/)
  for (const label of Object.values(labels)) assert.ok(text.includes(label + '\r\n'))
  for (const value of ['1,5 kg', 'a = ?', 'ΣF = ma', 'm/s²', 'Δv\r\nt = 2 s\r\n<img>', '2. Next']) {
    assert.ok(text.includes(value))
  }
  assert.doesNotMatch(text, /\0|(?<!\r)\n|updated|pinned|draft/)
  assert.equal(new TextDecoder('utf-8', { fatal: true }).decode(new TextEncoder().encode(text)), text)
})

test('reject unknown or malformed notebooks before editing', () => {
  const page = blankPage()
  for (const value of [null, [], { schema: 2, pages: [] }, { pages: [] }, { other: true },
    ...[null, {}, { ...page, extra: true }, { ...page, given: 15 }, { ...page, pinned: 'false' },
      { ...page, mode: 'other' }, { ...page, updated: Infinity }].map(p => ({ schema: 1, pages: [p] }))
  ]) assert.throws(() => readBook(value), TypeError)
})

test('autosave serializes snapshots and does not acknowledge a newer conflicting edit', async () => {
  const a = Promise.withResolvers()
  const b = Promise.withResolvers()
  const sent = []
  const states = []
  const writer = createWriter(data => {
    sent.push(data)
    return sent.length === 1 ? a.promise : b.promise
  }, state => states.push(state))
  const book = readBook({})
  const page = { ...blankPage(), given: '2 kg' }
  remember(book, page)
  const first = writer.stage(book, true)
  page.mode = 'free'
  writer.stage(book)
  page.free = 'B'
  writer.stage(book, true)
  assert.equal(sent.length, 1)
  assert.equal(sent[0].pages[0].mode, 'steps')
  a.resolve()
  await Promise.resolve()
  assert.equal(sent.length, 2)
  assert.equal(sent[1].pages[0].free, 'B')
  b.reject({ status: 409 })
  await first
  assert.equal(writer.state().problem, 'conflict')
  assert.ok(states.every(s => s.dirty))
  page.free += ' edited'
  writer.stage(book, true)
  await writer.retry()
  await writer.flush()
  assert.equal(sent.length, 2)
  assert.ok(exportText(book.pages).includes('B edited'))
  assert.ok(exportText(book.pages).includes('2 kg'))
  writer.stop()
})

test('transient failure retains the latest snapshot until explicit retry', async () => {
  const sent = []
  const writer = createWriter(data => {
    sent.push(data)
    if (sent.length === 1) throw new Error('offline')
  }, () => {})
  await writer.stage({ value: 1 }, true)
  assert.equal(writer.state().problem, 'error')
  writer.stage({ value: 2 }, true)
  assert.equal(sent.length, 1)
  await writer.retry()
  assert.deepEqual(sent, [{ value: 1 }, { value: 2 }])
  assert.equal(writer.state().dirty, false)
  writer.stop()
})

test('enforce 128 KiB of serialized UTF-8 bytes including escaping, resume after shrinking', async () => {
  const book = readBook({})
  const page = { ...blankPage(), free: '²\n"Δ' }
  remember(book, page)
  page.free += 'x'.repeat(MAX_BYTES - Buffer.byteLength(JSON.stringify(book)))
  assert.equal(jsonBytes(JSON.stringify(book)), MAX_BYTES)
  const sent = []
  const writer = createWriter(data => sent.push(data), () => {})
  page.free += 'a'
  await writer.stage(book, true)
  assert.equal(writer.state().problem, 'size')
  assert.equal(sent.length, 0)
  page.free = page.free.slice(0, -1)
  await writer.stage(book, true)
  assert.equal(sent.length, 1)
  assert.equal(writer.state().dirty, false)
  writer.stop()
})

test('timed writes coalesce and stop cancels pending work', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const sent = []
  const writer = createWriter(data => sent.push(data), () => {})
  writer.stage({ value: 1 })
  writer.stage({ value: 2 })
  t.mock.timers.tick(450)
  await Promise.resolve()
  assert.deepEqual(sent, [{ value: 2 }])
  writer.stage({ value: 3 })
  writer.stop()
  t.mock.timers.tick(1000)
  assert.equal(sent.length, 1)
})

test('leaving ignores late failures and never sends queued snapshots', async () => {
  const request = Promise.withResolvers()
  let writes = 0
  let notifications = 0
  const writer = createWriter(() => { writes++; return request.promise }, () => notifications++)
  const sent = writer.stage({ value: 1 }, true)
  writer.stage({ value: 2 }, true)
  writer.stop()
  request.reject({ status: 409 })
  await sent
  assert.equal(writes, 1)
  assert.equal(notifications, 2)
  assert.equal(await mount(null, { signal: AbortSignal.abort() }), undefined)
})
