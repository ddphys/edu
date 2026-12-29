'use strict'

async function open({page,role,go},user){
  await role(user)
  await go('skills')
  return page.locator('[data-module="skills"]')
}

const task=(root,n)=>root.locator(`.sk-plan .sk-item:has([data-sk="pick"][data-v="${n}"])`)

async function add(root,n,action,assert){
  await root.locator(`[data-sk="cell"][data-surface="map"][data-v="s1"][data-n="${n}"]`).click()
  assert(await task(root,n).count()===0,`skills: topic ${n} already assigned`)
  await root.locator(`[data-sk="${action}"]`).click()
  await task(root,n).waitFor()
}

async function readPlan(root,assert){
  const plan=[]
  for(const [n,source] of [[22,'От учителя'],[24,'Моя тренировка']]){
    const item=task(root,n)
    await item.waitFor()
    assert((await item.locator('.sk-summary').innerText()).startsWith(source+' ·'),`skills: wrong source for ${n}`)
    const id=await item.locator('form[data-target]').getAttribute('data-target')
    const question=await item.locator('p').first().innerText()
    assert(id && question && await item.locator('[data-answer]').getAttribute('data-answer')===id,`skills: incomplete task ${n}`)
    plan.push({id,question})
  }
  assert(plan[0].id!==plan[1].id,'skills: duplicate target')
  return plan
}

module.exports={
  async seed(ctx){
    const teacher=await open(ctx,'t1')
    await add(teacher,22,'assign',ctx.assert)
    const pupil=await open(ctx,'s1')
    await add(pupil,24,'personal',ctx.assert)
    return readPlan(pupil,ctx.assert)
  },
  async verify(ctx){
    const {saved,assert}=ctx
    const teacher=await open(ctx,'t1')
    await task(teacher,22).waitFor()
    assert(await task(teacher,22).locator('p').first().innerText()===saved[0].question,'skills: teacher assignment changed')
    assert(await task(teacher,24).count()===0,'skills: private task exposed to teacher')
    const plan=await readPlan(await open(ctx,'s1'),assert)
    for(const [i,t] of plan.entries()){
      assert(t.id===saved[i].id && t.question===saved[i].question,`skills: restored task ${i} differs`)
    }
  }
}
