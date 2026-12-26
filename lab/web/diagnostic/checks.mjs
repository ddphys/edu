import test from 'node:test'
import assert from 'node:assert/strict'
import { areas } from './items.mjs'
import { at, frontier, jump, record, report, size, start } from './practice.mjs'
import { mount } from './index.mjs'

const kinds = ['first', 'second', 'fixed', 'basis', 'transfer']

function answer(run, state) {
  const { question } = at(run, run.position)
  const choice = state === 'skip' ? null : state === 'miss' ? (question.key + 1) % 4 : question.key
  record(run, choice, state === 'doubt')
  jump(run, run.position + 1)
}

function complete(mode, pattern) {
  const run = start(mode)
  for (let i = 0; i < size; i++) answer(run, pattern[i % pattern.length])
  return run
}

test('25 unique prompts, four distinct options, explicit keys and practice links', () => {
  assert.equal(areas.length, 5)
  const prompts = new Set()
  for (const area of areas) {
    assert.ok(['graphs', 'units', 'atlas', 'cards'].includes(area.tool))
    for (const kind of kinds) {
      const q = area[kind]
      prompts.add(q.text)
      assert.equal(q.options.length, 4)
      assert.equal(new Set(q.options).size, 4)
      assert.ok(q.options[q.key] && q.skill && q.why && q.practice)
    }
  }
  assert.equal(prompts.size, 25)
  assert.equal(typeof mount, 'function')
})

test('recalculate numeric results and verify conceptual choices independently', () => {
  const expected = [
    [(3-9)/4, -2+3*5, 7+5, null, 2*18/3],
    [(1.4-0.4)/5, 0.035*1000, 105-80, 7-1, (20+4*(50-20)/6)/1000],
    [2700/9, null, 45*(38-30), 31-18, (150*60+350*20)/500],
    [18*0.25, null, 0.4*30, null, 8*5/(5+15)],
    [18/12, 1/0.004, 7.2/4, null, 2.4*10/8]
  ]
  expected.forEach((row, i) => row.forEach((n, j) => {
    if (n === null) return
    const q = areas[i][kinds[j]]
    const actual = parseFloat(q.options[q.key].replace('−', '-').replace(',', '.'))
    assert.ok(Math.abs(actual - n) < 1e-10, q.skill)
  }))
  assert.deepEqual([areas[0].basis.key, areas[2].second.key, areas[3].second.key,
    areas[3].basis.key, areas[4].basis.key], [0,2,1,2,0])
})

test('mixed order rotates across all five areas three times regardless of answers', () => {
  for (const state of ['ok', 'miss', 'skip', 'doubt']) {
    const run = complete('mixed', [state])
    assert.equal(size, 15)
    for (let i = 0; i < size; i++) {
      assert.equal(at(run, i).area, areas[i % 5])
      assert.equal(at(run, i).kind, kinds[Math.floor(i / 5)])
    }
  }
})

test('all branch pairs and third outcomes keep three checks per area and trace the first actionable item', () => {
  const states = ['ok', 'miss', 'skip', 'doubt']
  for (const a of states) for (const b of states) for (const c of states) {
    const pattern = [a,b,c]
    const kind = [a,b].some(s => ['miss','doubt'].includes(s)) ? 'basis' :
      [a,b].includes('skip') ? 'fixed' : 'transfer'
    const result = report(complete('branch', pattern))
    assert.equal(result.length, 5)
    result.forEach((r, i) => {
      assert.equal(r.area, areas[i])
      assert.deepEqual(r.entries.map(e => e.kind), ['first', 'second', kind])
      assert.ok(r.entries[2].reason)
      assert.equal(r.correct + r.missed + r.skipped, 3)
      assert.equal(r.correct, pattern.filter(s => ['ok','doubt'].includes(s)).length)
      assert.equal(r.unsure, pattern.filter(s => s === 'doubt').length)
      assert.equal(r.skipped, pattern.filter(s => s === 'skip').length)
      const focus = ['miss','doubt','skip'].map(s => pattern.indexOf(s)).find(n => n !== -1)
      if (r.skipped === 3) assert.equal(r.advice, null)
      else if (focus === undefined) assert.equal(r.advice.text, r.area.extension)
      else {
        assert.equal(r.advice.index, 3*i + focus)
        assert.equal(r.advice.text, r.entries[focus].question.practice)
      }
    })
  }
})

test('correct opener and missed transfer retain both facts, no hidden aggregate', () => {
  const summary = report(complete('branch', ['ok','ok','miss']))[0]
  assert.equal(summary.entries[0].result, 'correct')
  assert.equal(summary.advice.index, 2)
  assert.equal(summary.advice.text, areas[0].transfer.practice)
})

test('revising a route invalidates only its obsolete follow-up and blocks completion', () => {
  const run = start('branch')
  for (let i = 0; i < 7; i++) answer(run, 'ok')
  jump(run, 0)
  assert.equal(record(run, areas[0].first.key, true), true)
  assert.equal(frontier(run), 2)
  assert.equal(at(run, 2).kind, 'basis')
  assert.equal(at(run, 2).reply, undefined)
  assert.ok(at(run, 5).reply)
  jump(run, 7)
  assert.equal(run.position, 0)
  assert.throws(() => report(run))
  jump(run, 2)
  answer(run, 'ok')
  assert.equal(frontier(run), 7)
  jump(run, 1)
  assert.equal(record(run, null, true), false)
  assert.equal(run.answers[1].unsure, false)
  assert.ok(run.answers[2])
  jump(run, 7)
  for (let i = 7; i < size; i++) answer(run, 'ok')
  assert.equal(report(run)[0].entries[2].question, areas[0].basis)
})

test('invalid input, incomplete or finished attempts and fresh starts stay isolated', () => {
  const run = start('mixed')
  for (const choice of [undefined, -1, 4, '0', 0.5, NaN]) assert.throws(() => record(run, choice))
  for (const n of [-1, 1, NaN, size]) jump(run, n)
  assert.equal(run.position, 0)
  assert.throws(() => report(run))
  const other = complete('branch', ['skip'])
  answer(run, 'ok')
  assert.equal(frontier(start('mixed')), 0)
  assert.equal(frontier(run), 1)
  jump(other, 0)
  assert.equal(other.position, size)
  assert.throws(() => record(other, 0))
  assert.ok(report(other).every(r => r.advice === null))
})
