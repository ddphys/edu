import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {mkdtempSync, readFileSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from '../../formuly/node_modules/playwright/index.mjs'
import {start} from '../server.mjs'

async function submit(page, form, endpoint, status = 200) {
  const [response] = await Promise.all([
    page.waitForResponse(r => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/' + endpoint),
    form.locator('button[type=submit]').click()
  ])
  assert.equal(response.status(), status, endpoint)
}

async function profile(page, login, password, current, wrongCurrent) {
  await page.locator(current ? '#role:not(.setup)' : '#role.setup').click()
  const dialog = page.locator('#account-box:modal')
  const user = dialog.locator('[name=login]')
  if (current) {
    assert.equal(await user.isEditable(), false)
    assert.equal(await user.inputValue(), login)
  } else await user.fill(login)
  await dialog.locator('[name=password]').fill(password)
  await dialog.locator('[name=repeatPassword]').fill(password)
  if (wrongCurrent) {
    await dialog.locator('[name=currentPassword]').fill(wrongCurrent)
    await submit(page, dialog, 'account', 403)
    await dialog.locator('[role=alert]:not(:empty)').waitFor()
  }
  if (current) await dialog.locator('[name=currentPassword]').fill(current)
  await submit(page, dialog, 'account')
  await dialog.locator('form').waitFor({state:'detached'})
  await dialog.locator('.dd-access__close').click()
  await dialog.waitFor({state:'hidden'})
  assert.equal(await page.locator('#role.setup').count(), 0)
}

async function login(page, name, password, role) {
  const form = page.locator('#login-form form')
  await form.locator('[name=login]').fill(name)
  await form.locator('[name=password]').fill(password)
  await submit(page, form, 'login', role ? 200 : 401)
  if (!role) return form.locator('[role=alert]:not(:empty)').waitFor()
  await page.locator('#content > .' + role + ':not([aria-busy])').waitFor()
  await form.waitFor({state:'detached'})
}

async function logout(page) {
  await page.locator('#exit').click()
  await page.locator('#login-form form').waitFor()
  assert.equal((await page.context().cookies()).length, 0)
  assert.equal(await page.locator('#content > *').count(), 0)
}

test('teacher and invited pupil retain separate accounts after restart and password rotation', async t => {
  const dir = mkdtempSync(join(tmpdir(),'ddfizz-browser-'))
  const path = join(dir,'school.sqlite')
  const secrets = Array.from({length:4}, () => randomBytes(20).toString('hex'))
  const [owner, original, changed, incorrect] = secrets
  const errors = []
  let browser, app
  t.after(async () => {
    try { await browser?.close() }
    finally {
      try { await app?.close() }
      finally { rmSync(dir, {recursive:true,force:true,maxRetries:3}) }
    }
  })
  const privateValue = value => secrets.some(secret => value.includes(secret))
  async function visit(url) {
    const target = new URL(url)
    assert.ok(target.origin === app.origin && !target.search)
    if (target.hash) {
      assert.ok(/^#login=[a-f0-9]{64}$/.test(target.hash))
      secrets.push(target.hash.slice(7))
    }
    const page = await browser.newPage({serviceWorkers:'block'})
    page.setDefaultTimeout(10000)
    page.on('pageerror', e => errors.push(e.name))
    await page.route('**/*', route => {
      const req = route.request()
      if (new URL(req.url()).origin !== app.origin || privateValue(req.url()) || privateValue(req.headers().referer ?? '')) {
        errors.push('Unexpected destination or secret in request URL or referrer')
        return route.abort()
      }
      return route.continue()
    })
    await page.goto(url)
    await page.locator('#frame:visible, #login-form form:visible').waitFor()
    assert.ok(!privateValue(page.url()), 'Ticket must leave the address bar')
    page.on('framenavigated', frame => {
      if (privateValue(frame.url())) errors.push('Secret in navigation URL')
    })
    return page
  }
  async function permissions(page, role) {
    assert.ok(page.url() === app.origin + '/#' + role)
    const teacher = role === 'teacher'
    assert.equal(await page.locator('#switcher').isVisible(),teacher)
    assert.equal(await page.locator('#navigation a[data-page=editor]').count(),Number(teacher))
    assert.equal(await page.locator('#navigation a[data-page=ideas]').count(),Number(teacher))
    const cookies = await page.context().cookies()
    assert.equal(cookies.length, 1)
    assert.equal(cookies[0].path, '/api')
    assert.ok(cookies[0].httpOnly && cookies[0].sameSite === 'Strict')
    assert.ok(!privateValue(JSON.stringify(await page.context().storageState())))
    for (const path of ['roster','bank','health','picks','study']) {
      const response = await page.request.get(app.origin + '/api/' + path, {headers:{'X-DDFizz':'1'}})
      assert.equal(response.status(), teacher === (path !== 'study') ? 200 : 403, role + ' ' + path)
      await response.dispose()
    }
  }

  app = await start({path})
  browser = await chromium.launch({channel:'chrome',headless:true})
  const teacher = await visit(app.url)
  // A teacher may explore the pupil view before creating a password.
  await teacher.locator('#role.setup').waitFor()
  await teacher.locator('#switcher').click()
  await teacher.locator('#content > .student:not([aria-busy])').waitFor()
  await teacher.reload()
  await teacher.locator('#content > .student:not([aria-busy])').waitFor()
  assert.ok(await teacher.locator('#role').isDisabled())
  await teacher.locator('#switcher').click()
  await teacher.locator('#content > .teacher:not([aria-busy])').waitFor()
  await profile(teacher, 'pilot.teacher', owner)
  await permissions(teacher,'teacher')
  await teacher.locator('[data-action=add]').click()
  await teacher.locator('[name=alias]').fill('Orbit 42')
  await submit(teacher,teacher.locator('.t-create'),'student')
  await teacher.locator('.t-main h2').filter({hasText:'Orbit 42'}).waitFor()
  await teacher.locator('[data-action=invite]').click()
  await teacher.locator('[data-action=issue]').click()
  const invitation = await teacher.locator('[name=url]').inputValue()
  const pupil = await visit(invitation)
  await profile(pupil, 'pilot.pupil', original)
  await permissions(pupil,'student')
  assert.ok((await pupil.locator('#role').innerText()).includes('Orbit 42'))
  const replay = await visit(invitation)
  await replay.locator('#login-form form').waitFor()
  assert.ok(replay.url() === app.origin + '/')
  assert.equal((await replay.context().cookies()).length, 0)
  await logout(pupil)
  await logout(teacher)
  for (const context of browser.contexts()) await context.close()
  await app.close()
  app = null
  assert.ok(!privateValue(readFileSync(path).toString('latin1')), 'Plaintext secret in closed SQLite file')

  app = await start({path})
  assert.ok(app.url === app.origin + '/', 'Enrolled teacher must sign in without a bootstrap ticket')
  const staff = await visit(app.url)
  const student = await visit(app.url)
  const second = await visit(app.url)
  await login(staff,'pilot.teacher',owner,'teacher')
  await staff.locator('.t-list .t-item').filter({hasText:'Orbit 42'}).waitFor()
  await login(student,'pilot.pupil',original,'student')
  await login(second,'pilot.pupil',original,'student')
  await profile(student,'pilot.pupil',changed,original,incorrect)
  await second.reload()
  await second.locator('#login-form form').waitFor()
  await permissions(staff,'teacher')
  await permissions(student,'student')
  await logout(student)
  await login(student,'pilot.pupil',original,null)
  await login(student,'pilot.pupil',changed,'student')
  await permissions(student,'student')
  await logout(student)
  await logout(staff)
  assert.deepEqual(errors,[])
  assert.ok(!privateValue(readFileSync(path).toString('latin1')), 'Plaintext secret in SQLite file')
})
