'use strict'

async function open({page,role,go}){
  await role('s1')
  await go('club')
  return page.locator('[data-module="club"]')
}

// The same actions also appear in the body. Use the persistent tab controls.
const tab=(root,key)=>root.locator(`[data-club="${key}"][aria-pressed]`).click()

async function checkCity(root,assert){
  await tab(root,'city')
  assert(await root.locator('.cl-body h2').innerText()==='Гавань · открыто 2 из 5','club: wrong lock count')
  for(const [i,state] of ['Свет есть','Свет есть','На очереди'].entries()){
    assert(await root.locator(`[data-club="site-${i}"] small`).innerText()===state,`club: wrong site ${i}`)
  }
}

module.exports={
  async seed(ctx){
    const {assert}=ctx
    const root=await open(ctx)
    await tab(root,'quest')
    const problem=root.locator('.cl-problem')
    for(const [name,answer,next] of [['Замок 1 · Вокзал','8','Замок 2 · Депо'],['Замок 2 · Депо','2','Замок 3 · Мост']]){
      assert(await problem.locator('h3').innerText()===name,'club: unexpected lock')
      await problem.locator('input[name="answer"]').fill(answer)
      await problem.locator('button[type="submit"]').click()
      await problem.getByRole('heading',{name:next,exact:true}).waitFor()
      assert((await root.locator('#cl-feedback').innerText()).startsWith('Верно!'),'club: answer not accepted')
    }
    await checkCity(root,assert)
    await tab(root,'boss')
    await root.locator('[data-club="start"]').click()
    const prompt=await root.locator('#cl-prompt').innerText()
    assert(prompt && (await problem.locator('h3').innerText()).startsWith('Удар 1 ·'),'club: lineup not saved')
    return {prompt}
  },
  async verify(ctx){
    const {assert,saved}=ctx
    const root=await open(ctx)
    await checkCity(root,assert)
    await tab(root,'boss')
    // Starting a new fight here would mask a missing weekly record.
    assert(await root.locator('[data-club="start"]').count()===0,'club: missing weekly fight')
    assert(await root.locator('#cl-prompt').innerText()===saved.prompt,'club: restored weekly task differs')
  }
}
