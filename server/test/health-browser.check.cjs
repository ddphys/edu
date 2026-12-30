// node server/test/health-browser.check.cjs — synthetic file:// reports only.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { render } = require('../windows/health.cjs')

function playwright() {
  try {
    return require('playwright') // project installation or NODE_PATH
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error
    return require(path.join(path.dirname(process.execPath), 'node_modules/@playwright/cli/node_modules/playwright'))
  }
}

const now = Date.parse('2026-12-29T12:00:00.000Z')
const ago = minutes => new Date(now - minutes * 60_000).toISOString()
const valid = {
  checked: ago(1), finished: ago(0), freeBytes: 6 * 2 ** 30,
  postgres: { state: 'verified', created: ago(2) },
  modules: {
    state: 'verified', checked: ago(0), date: ago(2), archiveDate: ago(2), good: 1, bad: 0,
    counts: {
      sheets: 0, steps: 0, space: 0, study: 0, exam: 0, skills: 0, club: 0, family: 0,
      ledger: 0, office: 1, inbox: 0, desk: 0, lab: 0, work: 1,
    },
  },
}
const low = { ...valid, freeBytes: 4 * 2 ** 30 }
const hostile = '</script><i data-report-probe>probe</i><script>alert(1)</script>' + 'x'.repeat(500)
const cases = [
  ['valid', valid, 'ok'],
  ['low', low, 'warn'],
  ['failed', { ...valid, postgres: { state: 'failed' } }, 'error'],
  ['modules-failed', { ...valid, modules: { state: 'failed', checked: ago(0), reason: 'source' } }, 'error'],
  ['stale', {
    ...valid, checked: ago(27), finished: ago(26),
    postgres: { ...valid.postgres, created: ago(28) },
    modules: { ...valid.modules, checked: ago(26), date: ago(28), archiveDate: ago(28) },
  }, 'error'],
  ['malformed', {
    ...valid, checked: hostile, postgres: { state: hostile, created: hostile },
    modules: { ...valid.modules, counts: { ...valid.modules.counts, work: hostile } },
  }, 'error'],
]

async function checkWidth(page, label) {
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const issues = document.documentElement.scrollWidth > width ? ['document'] : []
    for (const element of document.querySelectorAll('.hero, .storage, .pair > article, summary, li, button')) {
      const box = element.getBoundingClientRect()
      if (box.width && (box.left < -1 || box.right > width + 1 || element.scrollWidth > element.clientWidth + 1)) {
        issues.push(element.tagName + '.' + element.className)
      }
    }
    return issues
  })
  assert.deepEqual(overflow, [], label)
}

async function checkReport(page, level, label) {
  const hero = page.locator('.hero')
  assert.equal(await hero.getAttribute('data-level'), level, label)
  assert.match(await page.locator('html').getAttribute('lang'), /^ru\b/i, label)
  assert.equal(await page.locator('[data-report-probe]').count(), 0, label)
  const cards = page.locator('.pair > article')
  assert.equal(await cards.count(), 2, label)
  for (const item of [hero, page.locator('.storage'), cards.first(), cards.last()]) {
    assert.ok(await item.isVisible(), label)
    assert.match(await item.innerText(), /[а-яё]/i, label)
  }

  const panels = page.locator('details.modules, details.guide')
  const summaries = page.locator('details.modules > summary, details.guide > summary')
  const rows = page.locator('details.modules > summary + ol > li')
  assert.equal(await summaries.count(), 2, label)
  assert.equal(await rows.count(), 14, label)
  assert.equal(await panels.evaluateAll(items => items.some(item => item.open)), false, label)
  assert.equal(await rows.first().isVisible(), false, label)
  await checkWidth(page, label + ' folded')
  for (const summary of await summaries.all()) await summary.click()
  assert.ok(await panels.evaluateAll(items => items.every(item => item.open)), label)
  assert.equal(await rows.filter({ visible: true }).count(), 14, label)
  const guide = page.locator('details.guide')
  assert.match((await guide.innerText()).replace(await guide.locator('summary').innerText(), ''), /[а-яё]/i, label)
  assert.doesNotMatch(await page.locator('body').innerText(), /\b(NaN|undefined|Invalid Date)\b/, label)
  await checkWidth(page, label + ' expanded')
}

async function checkLiveExpiry(page, label) {
  const cards = page.locator('.pair > article')
  const levels = () => cards.evaluateAll(items => items.map(item => item.dataset.level))
  assert.deepEqual(await levels(), ['ok', 'error'], label + ' before expiry')
  const problem = cards.last().locator('p')
  const detail = await problem.innerText()
  assert.match(detail, /источник на D/i, label)
  try {
    await page.clock.setFixedTime(new Date(now + 26 * 60_000))
    await page.evaluate(() => window.dispatchEvent(new Event('pageshow')))
    assert.equal(await page.locator('.hero').getAttribute('data-level'), 'error', label)
    assert.deepEqual(await levels(), ['error', 'error'], label + ' after expiry')
    assert.equal(await problem.innerText(), detail, label + ' original problem')
    await checkWidth(page, label + ' expired')
  } finally {
    await page.clock.setFixedTime(new Date(now))
  }
}

async function checkViewport(browser, directory, width, colorScheme) {
  const context = await browser.newContext({
    viewport: { width, height: 900 }, colorScheme, locale: 'ru-RU',
    offline: true, serviceWorkers: 'block',
  })
  const issues = []
  const view = width + ' ' + colorScheme
  try {
    const page = await context.newPage()
    page.setDefaultTimeout(5_000)
    await page.clock.setFixedTime(new Date(now))
    let allowed
    context.on('request', request => {
      if (request.url() !== allowed) issues.push('unexpected request ' + request.url())
    })
    await context.route('**/*', route => route.request().url() === allowed ? route.continue() : route.abort())
    page.on('websocket', socket => issues.push('socket ' + socket.url()))
    page.on('pageerror', error => issues.push(error.message))
    page.on('console', message => {
      if (message.type() === 'error') issues.push(message.text())
    })
    page.on('dialog', dialog => {
      issues.push('dialog ' + dialog.type())
      return dialog.dismiss()
    })
    for (const [name, data, level] of cases) {
      const label = view + ' ' + name
      const file = path.join(directory, name + '.html')
      fs.writeFileSync(file, render(data, now))
      allowed = pathToFileURL(file).href
      await page.goto(allowed)
      await checkReport(page, level, label)
      if (name === 'modules-failed') await checkLiveExpiry(page, label)
      if (name === 'valid') {
        fs.writeFileSync(file, render(low, now))
        await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: /обнов/i }).click()])
        assert.equal(page.url(), allowed, label)
        assert.equal(await page.locator('.hero').getAttribute('data-level'), 'warn', label + ' refresh')
      }
      assert.deepEqual(issues, [], label)
    }
  } finally {
    await context.close()
  }
}

async function main() {
  const root = process.platform === 'win32' && fs.existsSync('D:/') ? 'D:/' : os.tmpdir()
  const directory = fs.mkdtempSync(path.join(root, 'edu-health-'))
  try {
    // Keep Playwright's disposable browser files alongside the fixtures.
    process.env.TEMP = process.env.TMP = process.env.TMPDIR = directory
    const browser = await playwright().chromium.launch({ channel: 'chrome', headless: true })
    try {
      for (const width of [1440, 390]) {
        for (const scheme of ['light', 'dark']) await checkViewport(browser, directory, width, scheme)
      }
    } finally {
      await browser.close()
    }
  } finally {
    fs.rmSync(directory, { recursive: true, force: true, maxRetries: 3 })
  }
  console.log('Health page passed: ' + cases.length + ' reports × 2 widths × 2 color schemes, disclosures, expiry and refresh')
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
