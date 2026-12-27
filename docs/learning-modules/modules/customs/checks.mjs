import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inspect, mount, passport, readNumber, stations } from './index.mjs'

const lockedSpeed = 1 * 4 / (1 + 1)
const good = [
  { keep: 0, drop: 1, number: String(0.5 * 2 * lockedSpeed ** 2) },
  { keep: 1, drop: 0, number: String(3 + 3) },
  { keep: 0, drop: 0, number: String(1.5 * Math.sqrt(4)) },
  { keep: 1, drop: 1, number: String(2 * 450 / 300) },
  { keep: 1, drop: 2, change: 0 }
]

test('all four crossings need the right claim, removed condition and prediction', () => {
  for (let i = 0; i < 4; i++) {
    const right = good[i]
    for (const keep of [0, 1]) for (const drop of [0, 1]) {
      for (const number of [right.number + ',00', right.number + '.01', '0', '-1', '']) {
        const outcome = inspect(i, { keep, drop, number })
        const error = keep !== right.keep ? 'keep' : drop !== right.drop ? 'drop' :
          number === right.number + ',00' ? null : 'number'
        assert.equal(outcome.key, error)
        assert.ok(outcome.message.length > 10)
      }
    }
    const predict = number => inspect(i, { ...right, number })
    assert.equal(predict(right.number + '.0000000000001').key, 'number')
    assert.notEqual(predict('0').message, predict(' ').message)
  }
  assert.match(inspect(0, good[0]).message, /8 Дж до 4 Дж/)
  assert.match(inspect(1, good[1]).message, /6 Вт/)
  assert.match(inspect(2, good[2]).message, /3 с/)
  assert.match(inspect(3, good[3]).message, /100 Дж больше/)
})

test('decimal point or comma, finite plain decimals only, at most 15 characters', () => {
  assert.equal(readNumber('  +4,00  '), 4)
  assert.equal(readNumber('-.2'), -0.2)
  assert.equal(readNumber('0'), 0)
  assert.equal(readNumber('4.0000000000000'), 4)
  for (const token of ['4.00000000000001', '', '  ', '1,2.0', '4 J', '0x4', '4e0', '.', '4,', 'Infinity', 'NaN', '1 2', null, 4]) {
    assert.equal(readNumber(token), null)
  }
})

test('invalid choices and crossings cannot earn stamps', () => {
  assert.equal(inspect(1).key, 'keep')
  for (const keep of [-1, 0.5, '0', null, undefined, true, 2, NaN]) {
    assert.equal(inspect(0, { ...good[0], keep }).key, 'keep')
  }
  for (const index of [-1, 5, 1.5, '1', null]) {
    assert.throws(() => inspect(index), RangeError)
    assert.throws(() => passport().visit(index), RangeError)
  }
})

test('wash bay needs three consistent decisions without a number', () => {
  let passed = 0
  for (const keep of [0, 1, 2]) for (const drop of [0, 1, 2]) for (const change of [0, 1, 2]) {
    const attempt = { keep, drop, change }
    if (inspect(4, attempt).key === null) {
      assert.deepEqual(attempt, good[4])
      passed++
    }
  }
  assert.equal(passed, 1)
  assert.equal(inspect(4, { ...good[4], change: undefined, number: '0' }).key, 'change')
  assert.match(inspect(4, good[4]).message, /сила вправо/)
})

test('skip, return, correct, stamp once, wrap, finish and reset independently', () => {
  const book = passport()
  Object.assign(book.page, good[0], { number: '8' })
  assert.equal(book.check().key, 'number')
  assert.equal(book.count, 0)
  for (const index of [4, 2, 1, 3]) {
    book.visit(index)
    Object.assign(book.page, good[index])
    book.check()
    book.check()
  }
  assert.equal(book.count, 4)
  assert.equal(book.next(), 0)
  book.visit(0)
  assert.equal(book.page.number, '8')
  assert.equal(book.page.issue.key, 'number')
  book.page.number = '4'
  book.check()
  assert.equal(book.count, 5)
  assert.equal(book.next(), null)
  book.retry()
  assert.equal(book.count, 4)
  assert.equal(book.next(), 0)
  assert.deepEqual(book.page, passport().page)
  assert.equal(passport().count, 0)
})

// A minimal host exercises the actual event handlers without a browser or DOM package.
function host() {
  const root = new EventTarget()
  const input = { focus() {} }
  const status = {}
  const fields = ['keep', 'drop', 'number', 'change'].map(field => ({
    dataset: { field }, classList: { toggle() {} },
    querySelectorAll: () => [],
    querySelector: key => key === '.cu-issue' ? status : input
  }))
  root.querySelector = () => input
  root.querySelectorAll = () => fields
  root.contains = () => true
  function send(type, props = {}) {
    const event = new Event(type, { cancelable: true })
    const target = { matches: () => true, closest: () => target, ...props }
    Object.defineProperty(event, 'target', { value: target })
    root.dispatchEvent(event)
  }
  return { root, input, send }
}

test('mount, navigate all diagrams, preserve raw draft safely, submit and abort', async () => {
  const { root, input, send } = host()
  const controller = new AbortController()
  await mount(root, { signal: controller.signal })
  const click = dataset => send('click', { dataset })
  const fill = values => {
    for (const [name, value] of Object.entries(values)) send('input', { name, value: String(value) })
  }
  fill({ number: '<unsafe>' })
  click({ visit: '1' })
  click({ visit: '0' })
  assert.equal(input.value, '<unsafe>')
  assert.doesNotMatch(root.innerHTML, /<unsafe>/)
  click({ retry: '' })
  assert.equal(input.value, '')
  for (const [index, item] of stations.entries()) {
    click({ visit: String(index) })
    assert.ok(root.innerHTML.includes(item.title))
    assert.equal(root.innerHTML.match(/<svg /g).length, 2)
    if (index === 4) assert.doesNotMatch(root.innerHTML, />Оставить<|>Убрать<|name="number"|Подсказка к расчёту/)
    else assert.match(root.innerHTML, /class="cu-tool" hidden/)
    send('submit')
    assert.match(root.innerHTML, /<form /)
    fill(good[index])
    send('submit')
    assert.ok(root.innerHTML.includes(item.result))
  }
  assert.match(root.innerHTML, /Все отметки собраны/)
  click({ again: '' })
  assert.match(root.innerHTML, /0\/5/)
  const before = root.innerHTML
  controller.abort()
  click({ visit: '4' })
  assert.equal(root.innerHTML, before)
})

test('offline embedding, scoped styles, narrow layout and notes', () => {
  const source = file => readFileSync(new URL(file, import.meta.url), 'utf8')
  const js = source('index.mjs')
  assert.doesNotMatch(js, /<\/script|<style|\bimport\b|\bfetch\(|\bdocument\./i)
  const css = source('style.css')
  assert.match(css, /@container customs/)
  assert.doesNotMatch(css, /url\(|@import/)
  for (const line of css.split('\n').map(s => s.trim())) {
    if (line.endsWith(',') || line.endsWith('{') && !line.startsWith('@container')) {
      assert.ok(line.startsWith('.customs '), line)
    }
  }
  const notes = source('NOTES.md')
  for (const id of ['25.4', '12.3', '12.5', 'R4', 'R5', 'P3', 'G1', 'G4']) assert.ok(notes.includes(id))
})
