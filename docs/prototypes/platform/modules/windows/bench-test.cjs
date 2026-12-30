'use strict'
// From modules: node --test windows/bench-test.cjs
const {test} = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const {chromium} = require(path.join(path.dirname(process.execPath), 'node_modules/@playwright/cli/node_modules/playwright'))
const url = pathToFileURL(path.join(__dirname, '../lab/bench.html')).href

async function check(page, voltage, r1, r2, closed = true) {
  const state = await page.evaluate(() => {
    const byId = id => document.getElementById(id)
    const readings = {}
    for (const id of ['itotal', 'i1', 'i2', 'resistance']) {
      const el = byId(id)
      readings[id] = {value: el.dataset.value, text: el.innerText.trim(), visible: el.checkVisibility()}
    }
    return {
      inputs: ['voltage', 'r1', 'r2'].map(id => byId(id).valueAsNumber),
      closed: byId('branch2').getAttribute('aria-pressed'),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      readings
    }
  })
  assert.deepEqual(state.inputs, [voltage, r1, r2])
  assert.equal(state.closed, String(closed))
  assert.equal(state.overflow, 0, 'horizontal overflow in pixels')
  const i1 = voltage / r1
  const i2 = closed ? voltage / r2 : 0
  const resistance = closed ? r1 * r2 / (r1 + r2) : r1
  for (const [id, expected] of Object.entries({i1, i2, itotal: i1 + i2, resistance})) {
    const {value, text, visible} = state.readings[id]
    assert.ok(value?.trim() && Math.abs(Number(value) - expected) < 1e-12, `${id}: expected ${expected}, got ${value}`)
    assert.ok(visible, `${id} hidden`)
    // Allow a decimal comma and rounding to the number of displayed places.
    const numbers = text.match(/[-−]?\d+(?:[.,]\d+)?/g) || []
    assert.ok(numbers.some(number => {
      const digits = number.split(/[.,]/)[1]?.length ?? 0
      const shown = Number(number.replace(',', '.').replace('−', '-'))
      return Math.abs(shown - expected) <= 0.5 * 10 ** -digits + 1e-12
    }), `${id}: expected ${expected}, displayed "${text}"`)
  }
}

async function exercise(page) {
  await page.goto(url)
  const branch = page.locator('button#branch2')
  const view = page.locator('button#view-switch')
  const voltage = page.locator('#voltage')
  const r1 = page.locator('#r1')
  const r2 = page.locator('#r2')
  for (const [slider, max] of [[voltage, 24], [r1, 20], [r2, 20]]) {
    assert.deepEqual(await slider.evaluate(el => [el.type, +el.min, +el.max, +(el.step || 1)]), ['range', 1, max, 1])
  }
  await check(page, 12, 6, 3)
  await branch.click()
  await check(page, 12, 6, 3, false)
  await r1.press('ArrowRight')
  await check(page, 12, 7, 3, false)
  await branch.click()
  await r2.press('ArrowRight')
  await voltage.press('ArrowLeft')
  await check(page, 11, 7, 4)

  assert.equal(await view.getAttribute('aria-pressed'), 'false')
  await view.click()
  assert.equal(await view.getAttribute('aria-pressed'), 'true')
  await check(page, 11, 7, 4)
  await view.press('Enter')
  assert.equal(await view.getAttribute('aria-pressed'), 'false')
  await check(page, 11, 7, 4)

  await r1.press('Home')
  await r2.press('Home')
  await voltage.press('End')
  await check(page, 24, 1, 1)
  await r1.press('End')
  await r2.press('End')
  await voltage.press('Home')
  await check(page, 1, 20, 20)
  await branch.click()
  await check(page, 1, 20, 20, false)
  await page.locator('button#reset').click()
  await check(page, 12, 6, 3)
}

test('Offline parallel circuit', async t => {
  const browser = await chromium.launch({channel: 'chrome', headless: true})
  t.after(() => browser.close())
  for (const width of [1440, 390]) {
    for (const colorScheme of ['light', 'dark']) {
      await t.test(`${width}px ${colorScheme}`, async t => {
        const viewport = {width, height: width === 1440 ? 930 : 844}
        const context = await browser.newContext({viewport, colorScheme, offline: true, serviceWorkers: 'block'})
        t.after(() => context.close())
        const issues = []
        context.on('request', req => {
          if (req.url() !== url && !/^(data|blob):/.test(req.url())) issues.push(`Unexpected ${req.resourceType()} request`)
        })
        await context.routeWebSocket('**/*', socket => {
          issues.push('Unexpected WebSocket')
          return socket.close()
        })
        const page = await context.newPage()
        page.setDefaultTimeout(7000)
        page.on('pageerror', error => issues.push(error.message))
        page.on('console', msg => { if (msg.type() === 'error') issues.push(msg.text()) })
        await exercise(page)
        assert.deepEqual(await page.evaluate(async () => ({
          local: localStorage.length, session: sessionStorage.length,
          databases: (await indexedDB.databases()).length, caches: (await caches.keys()).length
        })), {local: 0, session: 0, databases: 0, caches: 0})
        assert.equal((await context.cookies()).length, 0)
        assert.deepEqual(issues, [])
      })
    }
  }
})
