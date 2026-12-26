import test from 'node:test'
import { EventEmitter, once } from 'node:events'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { openStore } from '../server/store.mjs'

const requireEdu = createRequire(new URL('../../formuly/package.json', import.meta.url))
const web = new URL('../web/', import.meta.url)
const origin = 'https://test.invalid'

function fixture(t) {
  const dir = mkdtempSync(join(import.meta.dirname, '.run-'))
  let now = 1800000000000
  const open = () => openStore(join(dir, 'study.sqlite'), { now: () => now })
  let db = open()
  t.after(() => {
    db.close()
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 })
  })
  const teacher = db.enter(db.start().code)
  const invite = db.handle(teacher, 'POST', '/invite', { _viewer: 1, studentId: 2 })
  const sid = db.enter(invite.url.split('=')[1])
  return {
    dir,
    student: (path, body) => path === '/account' && !body
      ? db.accounts.info(sid, db.session(sid).id)
      : db.handle(sid, body ? 'POST' : 'GET', path, body),
    roster: () => db.handle(teacher, 'GET', '/roster'),
    advance() { now += 60_000 },
    reopen() { db.close(); db = open() }
  }
}

test('reopen before a solve distinguishes a retry from a new identical answer', t => {
  const f = fixture(t)
  const body = { _viewer: 2, id: 1, kind: 'submit', input: ['4'], requestId: 'original-001' }
  const first = f.student('/act', body)
  assert.equal(first.kind, 'wrong')
  f.advance()
  f.reopen()
  assert.deepEqual(f.student('/act', body), JSON.parse(JSON.stringify(first)))
  assert.throws(() => f.student('/act', { ...body, input: ['2'] }), { status: 409 })
  assert.equal(f.roster().attempts.length, 1)
  const next = f.student('/act', { ...body, requestId: 'distinct-002' })
  assert.equal(next.assignment.state.errors, 2)
  assert.equal(f.roster().attempts.length, 2)
})

for(const late of [true,false])
test(late ? 'late first response must show current progress' : 'two tabs recover a lost response after a later solve', async t => {
  const f = fixture(t)
  // Keep the temporary browser profile and artifacts beside this test.
  for (const key of ['TEMP', 'TMP', 'TMPDIR']) {
    const original = process.env[key]
    process.env[key] = f.dir
    t.after(() => {
      if (original === undefined) delete process.env[key]
      else process.env[key] = original
    })
  }
  const { chromium } = requireEdu('playwright')
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    t.diagnostic('Chrome ' + browser.version())
    const context = await browser.newContext({ serviceWorkers: 'block', offline: true })
    context.setDefaultTimeout(5000)
    const a = await context.newPage()
    const b = await context.newPage()
    const actions = [], reads = [], errors = []
    const events = new EventEmitter()
    const release = Promise.withResolvers()
    const assets = /^(?:index\.html|(?:(?:student|focus)\/)?[\w-]+\.(?:css|mjs))$/
    // No listener or passthrough. Both pages use the same synthetic session.
    await context.route('**/*', async route => {
      const req = route.request()
      const url = new URL(req.url())
      if (url.origin !== origin) return route.abort()
      const name = url.pathname.slice(1) || 'index.html'
      if (assets.test(name)) {
        const contentType = name.endsWith('.mjs') ? 'text/javascript' : name.endsWith('.css') ? 'text/css' : 'text/html'
        return route.fulfill({ path: fileURLToPath(new URL(name, web)), contentType: contentType + '; charset=utf-8' })
      }
      if (!name.startsWith('api/')) return route.abort()
      const path = name === 'api/session' ? '/me' : name.slice(3)
      const tab = req.frame().page() === a ? 'A' : 'B'
      const body = req.postDataJSON() ?? undefined
      let result
      try {
        result = f.student(path, body)
      } catch (e) {
        if (path !== '/notes/student' || e.status !== 409) errors.push(e.message)
        return route.fulfill({ status: e.status ?? 500, json: { message: e.message } })
      }
      if (path === '/study') reads.push([tab, actions.length])
      if (path === '/act') {
        actions.push({ tab, body, result })
        if (actions.length === 1) {
          if (!late) return route.abort('failed')
          events.emit('committed')
          await release.promise
        }
      }
      return route.fulfill({ json: result })
    })
    for (const page of [a, b]) {
      page.on('pageerror', e => errors.push(e.message))
      await page.goto(origin)
      assert.deepEqual(errors, [])
      await page.locator('.focus-panel button').click()
      await page.locator('form input[name=part0]').fill(page === a ? '4' : '2')
    }
    const submit = page => page.locator('.question form button[type=submit]').click()
    const committed = late ? once(events, 'committed', { signal: AbortSignal.timeout(10000) })
      : a.locator('.feedback:not(:empty)').waitFor()
    await Promise.all([committed, submit(a)])
    f.advance()
    await submit(b)
    await b.locator('.grade-label').waitFor()
    const solved = f.student('/study').assignments.find(x => x.id === 1)
    assert.deepEqual([solved.state.status, solved.state.errors, solved.state.xp], ['correct', 1, 8])
    assert.ok(solved.solution)
    f.advance()
    if (late) release.resolve()
    else {
      f.reopen()
      await submit(a)
    }
    await a.locator('.grade-label, form:not([inert]) .feedback:not(:empty)').waitFor()
    assert.deepEqual(errors, [])
    assert.deepEqual(actions.map(x => [x.tab, x.result.kind]), late
      ? [['A', 'wrong'], ['B', 'correct']]
      : [['A', 'wrong'], ['B', 'correct'], ['A', 'wrong']])
    if (!late) {
      assert.deepEqual(actions[2].body, actions[0].body)
      assert.notEqual(actions[0].body.requestId, actions[1].body.requestId)
      assert.deepEqual(actions[2].result, JSON.parse(JSON.stringify(actions[0].result)))
      const old = actions[2].result.assignment.state
      assert.deepEqual([old.status, old.xp], ['pending', 0])
      assert.ok(reads.some(([tab, count]) => tab === 'A' && count === 3), 'A refreshed after replay')
    }
    const { attempts, assignments } = f.roster()
    assert.deepEqual(attempts.map(x => [x.assignmentId, x.kind, x.input]), [[1, 'correct', ['2']], [1, 'wrong', ['4']]])
    const row = assignments.find(x => x.id === 1)
    assert.deepEqual([row.status, row.errors, row.xp, row.updatedAt], ['correct', 1, 8, solved.updatedAt])
    assert.deepEqual(f.student('/study').assignments.find(x => x.id === 1), solved)
    for (const page of [b, a]) {
      assert.equal(await page.locator('.question form').count(), 0, 'solved task must not reopen')
      const grade = page.locator('.grade-label')
      assert.ok(await grade.isVisible())
      assert.match(await grade.innerText(), /\+8 XP$/)
      assert.ok(await page.locator('.solution-box').isVisible())
      assert.equal(await page.locator('.solution-box').innerText(), solved.solution)
    }
    assert.equal(await a.locator('.grade-label').innerText(), await b.locator('.grade-label').innerText())
    for (const page of [a, b]) {
      await page.locator('.view-tabs button').first().click()
      assert.ok(await page.locator('.dash-row').first().locator('.correct').isVisible())
      assert.equal(await page.locator('.dash-stats strong').last().innerText(), '8')
      assert.match(await page.locator('.study-dial').innerText(), /^1 \/ /)
    }
  } finally {
    await browser.close()
  }
})
