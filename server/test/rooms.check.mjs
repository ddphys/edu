import assert from 'node:assert/strict'

async function checkRooms(page, inspect) {
  const find = selector => page.locator(selector)
  const click = selector => find(selector).first().click()
  for (const mode of ['bench','cut','wall','case','dispatch','air']) {
    await click(`[data-scenario=${mode}]`)
    await find(`.rm-${mode}`).waitFor()
    await inspect(page, mode + '-entry')
    const pressed = async selector => assert.equal(await find(selector).getAttribute('aria-pressed'), 'true')
    if (mode === 'bench') {
      await click('[data-bn=add]')
      assert.equal(await find('.bn-row').count(), 4)
      await find('[data-note="0"]').fill('g = 10')
      await find('.bn-pad').focus()
      await find('.bn-pad').press('Space')
      await find('.bn-pad').press('ArrowRight')
      await find('.bn-pad').press('Space')
      await click('[data-bn=undo]')
      await click('[data-bn=answer]')
      assert.equal(await find('[data-note="0"]').inputValue(), 'g = 10')
    } else if (mode === 'cut') {
      await find('.ct-range').press('Home')
      await find('.ct-range').press('ArrowRight')
      assert.equal(await find('.ct-range').inputValue(), '1')
      await click('[data-cut=in]')
      await click('[data-cut=next]')
      await click('[data-cut=go]')
      assert.equal(await find('[data-room-jump]').inputValue(),'1')
    } else if (mode === 'wall') {
      await click('[data-grip="2"]')
      await click('[data-grip="0"]')
      await pressed('[data-grip="2"]')
      await click('.w-go')
      assert.equal(await find('[data-room-jump]').inputValue(),'2')
    } else if (mode === 'case') {
      await find('[data-case-field=clue]').fill('t = ?')
      await click('[data-case-link]')
      await pressed('[data-case-link]')
      assert.equal(await find('[data-case-field=clue]').inputValue(), 't = ?')
      await click('.cs-open')
    } else if (mode === 'dispatch') {
      await click('[data-rd=minutes-10]')
      await click('[data-rd=energy-0]')
      await pressed('[data-rd=minutes-10]')
      await pressed('[data-rd=energy-0]')
      await click('.rd-go')
      await click('[data-rd=clock]')
      await click('[data-rd=clock]')
    } else {
      await click('[data-air=dial]')
      await click('[data-air="0"]')
      await pressed('[data-air="0"]')
      await click('[data-air=filter]')
      await pressed('[data-air=filter]')
      await click('.air-send')
    }
    await find('.rm-stage .problem .response').waitFor()
    assert.equal(await find('form.response').count(),1)
    await inspect(page, mode + '-work')
    await find('[data-room-jump]').selectOption('5')
    await find('.problem :is(#photo,.photo-panel)').first().waitFor()
    await inspect(page, mode + '-photo')
    await click('[data-room-close]')
  }
}

async function checkPayment(teacher, family, inspect) {
  const example = teacher.locator('[data-pay-preview]')
  await teacher.locator('[data-payment-example]').click()
  await example.locator('[name=group]').fill('7Б')
  const amount = example.locator('[name=amount]')
  await amount.fill('0')
  await example.locator('[type=submit]').click()
  await example.locator('[role=alert]').waitFor()
  assert.ok(!await example.locator('[data-pay-result]').isVisible())
  await amount.fill('850,50')
  await example.locator('[type=submit]').click()
  const url = new URL(await example.locator('[data-pay-result] input').inputValue())
  assert.equal(url.origin,new URL(teacher.url()).origin)
  assert.ok(url.hash.startsWith('#sample-pay/'))
  await inspect(teacher,'teacher-example')
  await example.locator('[data-close]').click()
  const requests=[]
  family.on('request', r=>{if(new URL(r.url()).pathname.startsWith('/api/'))requests.push(r.method())})
  await family.goto(url.href)
  await family.locator('.pay-total').waitFor()
  assert.match(await family.locator('.pay-total strong').innerText(), /850,50/)
  assert.equal(await family.locator('input,form').count(),0)
  await inspect(family,'family-example')
  await family.goto(url.origin+'/#sample-pay/invalid')
  await family.locator('.pay-family:not(:has(.pay-total)) h1').waitFor()
  assert.equal(await family.locator('.pay-total').count(),0)
  assert.deepEqual(requests,[])
  await family.close()
}

export { checkRooms, checkPayment }
