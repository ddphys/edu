// Browser checks for the demo cards. Needs `pnpm preview --port 4173` and Playwright with Chromium.
// BASE=http://127.0.0.1:4173 SHOTS=./test-results/shots node tests/demo-check.cjs
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const OUT = process.env.SHOTS || './test-results/shots';
require('fs').mkdirSync(OUT, { recursive: true });

const results = [];
const check = (name, ok, extra = '') => results.push([ok ? 'OK  ' : 'FAIL', name, extra]);

(async () => {
  const browser = await chromium.launch(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {});
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 820 }, deviceScaleFactor: 1, colorScheme: 'light' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts|net::ERR/i.test(m.text())) errors.push('console: ' + m.text()); });
  const visibleDef = () => page.locator('.hover-explanation.visible').count();

  await page.goto(BASE + '/#m01', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#equation-container .katex');
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + '/m01-light.png' });

  const widths = await page.evaluate(() => ({
    side: document.querySelector('.sidebar').getBoundingClientRect().width,
    editor: Math.round(document.querySelector('.editor-sidebar').getBoundingClientRect().width),
  }));
  check('catalog 280px, editor collapsed by default', widths.side === 280 && widths.editor === 44, JSON.stringify(widths));
  check('no hint line, placeholder shown in definition slot', (await page.locator('.subtitle').count()) === 0 && (await page.locator('.def-placeholder').isVisible()));
  check('attribution removed from page', !(await page.locator('body').innerText()).includes('Equations Explained'));

  // M01
  const sx = page.locator('#equation-container .term-sx');
  check('M01: s_x appears twice in formula', (await sx.count()) === 2);
  await sx.first().hover();
  await page.waitForTimeout(250);
  check('M01: hover shows definition', (await visibleDef()) === 1);
  const defText = (await page.locator('.hover-explanation').innerText()).replace(/\s+/g, ' ');
  check('M01: definition has symbol, meaning and unit "м"', /Проекция перемещения/.test(defText) && /Единица м( |$)/i.test(defText), defText);
  check('M01: overlay highlights both s_x', (await page.locator('.selection-overlay rect').count()) === 2);
  check('M01: description phrases active', (await page.locator('.static-description span.term-sx.active').count()) === 2);

  await sx.first().click();
  await page.mouse.move(700, 790);
  await page.waitForTimeout(250);
  check('M01: click pins definition', (await visibleDef()) === 1);
  await page.screenshot({ path: OUT + '/m01-light-pinned.png' });
  await page.locator('#equation-container .term-vx').first().click();
  check('M01: click on another term switches pin', /скорост/i.test(await page.locator('.hover-explanation').innerText()));
  await page.locator('#equation-container .term-vx').first().click();
  await page.mouse.move(700, 790);
  await page.waitForTimeout(250);
  check('M01: second click unpins', (await visibleDef()) === 0);

  await page.locator('.static-description span.term-time').first().click();
  await page.mouse.move(700, 790);
  await page.waitForTimeout(250);
  check('M01: click in description pins', (await visibleDef()) === 1);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  check('M01: Escape clears pin', (await visibleDef()) === 0);

  await page.locator('#equation-container .term-sx').first().focus();
  await page.waitForTimeout(250);
  check('M01: focus shows definition', (await visibleDef()) === 1);
  await page.keyboard.press('Enter');
  await page.locator('#equation-container .term-vx').first().focus();
  await page.waitForTimeout(250);
  check('M01: Enter pins from keyboard', /перемещени/i.test(await page.locator('.hover-explanation').innerText()));
  await page.keyboard.press('Escape');
  await page.locator('body').click({ position: { x: 700, y: 790 } });

  // palettes
  const colorOf = () => page.locator('#equation-container .term-sx').first().evaluate((e) => getComputedStyle(e).color);
  const c1 = await colorOf();
  await page.getByRole('radio', { name: 'Доступная' }).click();
  const c2 = await colorOf();
  await page.getByRole('radio', { name: 'Без цвета' }).click();
  const c3 = await colorOf();
  check('palettes change colors', c1 !== c2 && c2 !== c3 && c3 === 'rgb(27, 33, 48)', [c1, c2, c3].join(' | '));
  await sx.first().hover();
  await page.waitForTimeout(250);
  check('no-color: definition still opens', (await visibleDef()) === 1);
  await page.getByRole('radio', { name: 'Яркая' }).click();

  // dark theme
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const bgLight = await bg();
  const lightTerm = await colorOf();
  await page.getByRole('button', { name: 'Тёмная тема' }).click();
  await page.waitForTimeout(250);
  const theme = await page.evaluate(() => document.documentElement.dataset.theme);
  const bgDark = await bg();
  const darkTerm = await colorOf();
  check('dark theme: toggle switches page and term colors', theme === 'dark' && bgLight !== bgDark && lightTerm !== darkTerm, [bgLight, bgDark, lightTerm, darkTerm].join(' | '));
  await page.screenshot({ path: OUT + '/m01-dark.png' });

  // M18 in dark
  await page.getByRole('button', { name: /M18/ }).click();
  await page.waitForTimeout(250);
  check('URL changes to #m18', page.url().endsWith('#m18'), page.url());
  check('M18: vector arrows rendered', (await page.locator('#equation-container .katex-html .accent').count()) >= 5);
  check('M18: F_i appears 3 times', (await page.locator('#equation-container .term-fi').count()) === 3);
  await page.locator('#equation-container .term-fi').nth(1).click();
  await page.mouse.move(700, 790);
  await page.waitForTimeout(250);
  check('M18: overlay highlights 3 force terms', (await page.locator('.selection-overlay rect').count()) === 3);
  await page.screenshot({ path: OUT + '/m18-dark-pinned.png' });
  await page.keyboard.press('Escape');

  // reload keeps theme
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#equation-container .katex');
  check('reload keeps card and dark theme', (await page.locator('h1').innerText()).includes('Второй закон') && (await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark');

  // T04 in dark
  await page.getByRole('button', { name: /T04/ }).click();
  await page.waitForTimeout(250);
  check('T04: monatomic gas restriction', /только к идеальному одноатомному газу/.test(await page.locator('.info-block.conditions').innerText()));
  check('T04: equivalent pressure-volume form', (await page.locator('#equation-container .term-pres').count()) === 1 && (await page.locator('#equation-container .term-vol').count()) === 1);
  await page.locator('#equation-container .term-du').first().click();
  await page.mouse.move(700, 790);
  await page.waitForTimeout(250);
  const box = await page.locator('.hover-explanation').boundingBox();
  check('T04: pinned definition visible without scrolling', box && box.y + box.height <= 820, JSON.stringify(box));
  await page.screenshot({ path: OUT + '/t04-dark-pinned.png' });
  await page.keyboard.press('Escape');
  await page.goBack();
  await page.waitForTimeout(250);
  check('history back opens previous card', page.url().endsWith('#m18'), page.url());

  // worked examples (M18 has a FIPI task and an author task)
  await page.waitForTimeout(250);
  const exs = page.locator('details.example');
  check('M18: one example, collapsed', (await exs.count()) === 1 && !(await exs.first().evaluate((d) => d.open)));
  await exs.first().locator('summary').click();
  await page.waitForTimeout(200);
  const cond = exs.first().locator('.ex-condition');
  check('M18 example: FIPI condition with superscript and source link', (await cond.innerText()).includes('7,5 кг') && (await cond.locator('sup').count()) === 1 && (await exs.first().locator('.ex-meta a').getAttribute('href')).includes('qid=19F564'));
  const sol = (await exs.first().locator('.ex-work').innerText()).replace(/\s+/g, ' ');
  check('M18 example: opens with condition and full solution', /дано/i.test(sol) && /найти/i.test(sol) && /решение/i.test(sol) && /ответ/i.test(sol), sol.slice(0, 160));
  const hand = await exs.first().locator('.ex-label').first().evaluate((e) => getComputedStyle(e).fontFamily);
  check('M18 example: labels in the interface font, no handwriting', /Golos/.test(hand) && !/Caveat/.test(hand), hand);
  await exs.first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: OUT + '/m18-dark-example.png' });

  // back to light, editor
  await page.getByRole('button', { name: 'Светлая тема' }).click();
  await page.goto(BASE + '/#m01', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#equation-container .katex');
  await page.getByRole('button', { name: 'Показать редактор' }).click();
  await page.waitForTimeout(400);
  const editorW = await page.evaluate(() => Math.round(document.querySelector('.editor-sidebar').getBoundingClientRect().width));
  check('editor opens to 500px', editorW === 500, String(editorW));
  const html0 = await page.locator('#equation-container .katex-html').innerHTML();
  await page.locator('.editor-container code').click();
  const placed = await page.evaluate(() => {
    const code = document.querySelector('.editor-container code');
    const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const i = n.textContent.indexOf('&=');
      if (i >= 0) {
        const r = document.createRange();
        r.setStart(n, i);
        r.collapse(true);
        const s = getSelection();
        s.removeAllRanges();
        s.addRange(r);
        return true;
      }
    }
    return false;
  });
  await page.keyboard.type('\\zzz ');
  await page.waitForTimeout(1200);
  const html1 = await page.locator('#equation-container .katex-html').innerHTML();
  check('editor: syntax error shows message and keeps preview', placed && (await page.locator('.formula-error').count()) === 1 && html1 === html0);
  await page.screenshot({ path: OUT + '/m01-light-editor-error.png' });
  check('editor: draft saved, reset button shown', (await page.getByRole('button', { name: 'Сбросить правки' }).count()) === 1);
  await page.getByRole('button', { name: 'Сбросить правки' }).click();
  await page.waitForTimeout(600);
  check('editor: reset removes error', (await page.locator('.formula-error').count()) === 0);
  await page.getByRole('button', { name: 'Скрыть редактор' }).click();
  await ctx.close();

  // mobile, light and dark
  for (const scheme of ['light', 'dark']) {
    const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme });
    const m = await mctx.newPage();
    await m.goto(BASE + '/#m18', { waitUntil: 'domcontentloaded' });
    await m.waitForSelector('#equation-container .katex');
    await m.waitForTimeout(400);
    const sw = await m.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    check(`mobile ${scheme}: no horizontal page scroll`, sw[0] <= sw[1], sw.join('/'));
    await m.locator('#equation-container .term-accel').first().tap();
    await m.waitForTimeout(300);
    check(`mobile ${scheme}: tap shows definition`, (await m.locator('.hover-explanation.visible').count()) === 1);
    await m.screenshot({ path: OUT + `/m18-mobile-${scheme}.png` });
    const mex = m.locator('details.example').first();
    await mex.locator('summary').tap();
    await m.waitForTimeout(250);
    await mex.scrollIntoViewIfNeeded();
    const sw2 = await m.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    check(`mobile ${scheme}: example open, no horizontal page scroll`, sw2[0] <= sw2[1], sw2.join('/'));
    await m.screenshot({ path: OUT + `/m18-mobile-${scheme}-example.png` });
    if (scheme === 'light') {
      await m.getByRole('button', { name: /Разделы/ }).click();
      await m.waitForTimeout(400);
      await m.screenshot({ path: OUT + '/mobile-catalog.png' });
    }
    await mctx.close();
  }
  await browser.close();

  console.log(results.map((r) => r.join('  ')).join('\n'));
  console.log(`passed ${results.filter((r) => r[0].trim() === 'OK').length} of ${results.length}`);
  console.log('errors:', errors.length ? errors : 'none');
  process.exit(results.some((r) => r[0].trim() === 'FAIL') ? 1 : 0);
})();
