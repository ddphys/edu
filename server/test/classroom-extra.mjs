import assert from 'node:assert/strict'
import { checkRooms } from './rooms.check.mjs'
import { readFile } from 'node:fs/promises'
import { allTasks, calcXp, fmtNumber, taskMaxXp } from '../../src/lib.js'

// The runner reads the original fixtures. Only individual attempts go through the UI.
const fixture = async name => JSON.parse(await readFile(new URL('../../public/content/courses/demo/' + name + '.json', import.meta.url), 'utf8'))
const course = await fixture('course')
const keys = (await fixture('answers')).tasks
const lesson = course.lessons[0]
const tasks = allTasks(lesson)
const [numeric, paired, radio, graph, multiple, tower] = tasks

async function publish(teacher, group) {
  await teacher.locator('.globalnav [data-go=editor]').click()
  const editor = teacher.locator('#editor-create')
  await editor.locator('[name=group]').selectOption(group)
  await editor.locator('[name=lesson]').selectOption(lesson.id)
  await editor.locator('[name=title]').fill(lesson.title)
  await editor.locator('[data-editor-preset=clear]').click()
  assert.equal(await editor.locator('[name=problem]:checked').count(), 0)
  await editor.locator('[data-editor-preset=all]').click()
  assert.deepEqual(await editor.locator('[name=problem]:checked').evaluateAll(list => list.map(el => el.value)), tasks.map(t => t.id))
  await editor.locator('button[type=submit]').click()
  await teacher.locator('#groups-assignment option:checked').filter({ hasText: lesson.title }).waitFor({ state: 'attached' })
  return teacher.locator('#groups-assignment').inputValue()
}

async function instrument(student, inspect) {
  await student.locator('.globalnav [data-go=lab]').click()
  await student.locator('.expo-lens').waitFor()
  await student.locator('[data-lab=pick][data-value=tie]').click()
  await student.locator('[data-lab=lock]').click()
  await student.locator('.lab-verdict').waitFor()
  await inspect(student, 'student-lab')
  await student.locator('[data-lab=experiment][data-value=break]').click()
  await student.locator('#lab-time').press('End')
  await inspect(student, 'student-break')
  await student.locator('.expo-lens').click()
  const timeline = student.locator('.inst-timeline')
  const distance = student.locator('[data-inst-out=distance]')
  for (const control of ['angle', 'speed', 'height']) {
    const previous = await distance.innerText()
    await student.locator('[data-inst-param=' + control + ']').press('ArrowRight')
    assert.notEqual(await distance.innerText(), previous, control)
  }
  await student.locator('[data-inst-action=rewind]').click()
  assert.equal(await timeline.inputValue(), '0')
  await student.locator('[data-inst-action=play]').click()
  await student.waitForFunction(() => document.querySelector('.inst-timeline').valueAsNumber > 0)
  await student.locator('[data-inst-mode=pause]').click()
  await student.locator('[data-inst-mode=resume]').waitFor()
  await timeline.press('End')
  assert.equal(await timeline.inputValue(), '1000')
  assert.equal(await student.locator('[data-inst-out=x]').innerText(), await distance.innerText())
  await inspect(student, 'student-instrument')
}

export async function checkActivities({ student, teacher, inspect, server, group }) {
  const assignment = await publish(teacher, group)
  const find = selector => student.locator(selector)
  const click = selector => find(selector).click()
  const check = name => inspect(student, 'student-' + name)
  const expected = new Map()
  const submitted = async (kind, selector = '#answer button[type=submit]', path = 'task/submit') => {
    const [response] = await Promise.all([
      student.waitForResponse(r => new URL(r.url()).pathname === '/api/' + path && r.request().method() === 'POST'),
      click(selector),
    ])
    assert.ok(response.ok(), path + ' HTTP ' + response.status())
    const result = await response.json()
    assert.equal(result.kind, kind, path)
    return result
  }
  const visit = async task => {
    await find('.problemhead h2').filter({ hasText: task.title }).waitFor()
    assert.equal(await find('.steps .active').getAttribute('data-pick'), task.id)
    await check(task.id)
  }
  const next = async task => {
    await click('[data-next]')
    await visit(task)
  }
  const choose = index => click('#answer label.option:has(input[value="' + index + '"])')
  const numbers = find('#answer [name=number]')
  const solve = async (task, hints = 0, errors = 0) => {
    const result = await submitted('correct')
    const xp = calcXp(task, course, hints, errors)
    assert.equal(result.state.xp, xp, task.id)
    assert.equal(result.revealed.solution, keys[task.id].solution, task.id)
    await find('.verdict.correct').waitFor()
    assert.equal(await find('.problemhead span').innerText(), xp + ' XP')
    expected.set(task.id, { status: 'correct', xp })
  }
  const practice = async status => {
    await click('[data-practice]')
    await find('[data-end-practice]').waitFor()
    if (status === 'skipped') await choose(keys[radio.id].correct[0])
    else await numbers.fill(fmtNumber(keys[tower.id].answer))
    await submitted('correct', '#answer button[type=submit]', 'classroom/practice')
    await find('.feedback.good').waitFor()
    await check('practice-' + status)
    await click('[data-end-practice]')
    await find('.verdict.' + status).waitFor()
  }

  await click('.globalnav [data-go=home]')
  await find('.assignment[data-id="' + assignment + '"]').waitFor()
  for (const look of ['poster', 'wave', 'scope', 'studio']) {
    await click('[data-look-choice=' + look + ']')
    assert.equal(await find('html').getAttribute('data-look'), look)
    assert.equal(await find('[data-look-choice][aria-pressed=true]').getAttribute('data-look-choice'), look)
    if (look === 'scope') {
      await click('.heroart .scope-rate')
      await find('.scope-phase').press('ArrowRight')
      assert.equal(await find('.scope-phase').inputValue(), '38')
      await click('.heroart .scope-play')
      await student.waitForFunction(() => document.querySelector('.scope-phase').valueAsNumber > 38)
      await click('.heroart .scope-play')
    }
    await check('home-' + look)
  }
  await click('.linehead [data-go=atlas]')
  const archive = find('[data-atlas-id="' + assignment + '"]')
  await archive.waitFor()
  assert.equal(await archive.locator('.atl-xp strong').innerText(), '11')
  await check('archive')
  await archive.click()
  await find('.hwcover').waitFor()
  assert.equal(await find('.coverrows .pick').count(), tasks.length)
  assert.equal(await find('.coverrows .pick.correct').getAttribute('data-pick'), tower.id)
  await check('full-lesson')
  await checkRooms(student,inspect)
  await click('.startline [data-go=map]')
  await find('.t-map').waitFor()
  assert.equal(await find('.map-point').count(), tasks.length)
  assert.equal(await find('.map-point.finished').getAttribute('data-map-task'), tower.id)
  await check('trajectory')
  await click('.map-point.finished')
  await visit(tower)
  assert.equal(await find('.problemhead span').innerText(), '11 XP')
  expected.set(tower.id, { status: 'correct', xp: 11 })
  await practice('correct')
  assert.equal(await find('.problemhead span').innerText(), '11 XP')
  await next(numeric)

  const hints = keys[numeric.id].hints
  assert.equal(await find('.hintitem').count(), 0)
  for (let i = 0; i < hints.length; i++) {
    const price = calcXp(numeric, course, i, 0) - calcXp(numeric, course, i + 1, 0)
    assert.equal(await find('[data-hint] span').innerText(), '−' + price + ' XP')
    const result = await submitted('hint', '[data-hint]', 'task/hint')
    assert.deepEqual(result.revealed.hints, hints.slice(0, i + 1))
    assert.equal(result.revealed.solution, null)
    await find('.hintitem').nth(i).waitFor()
    assert.equal(await find('.hintitem').count(), i + 1)
  }
  assert.equal(await find('[data-hint]').count(), 0)
  await check('hints')
  await numbers.fill(fmtNumber(keys[numeric.id].answer))
  await solve(numeric, hints.length)
  await click('.worked summary')
  await find('.worked[open] .rich').waitFor()
  await check('solution')
  await next(paired)

  const [first, second] = keys[paired.id].parts
  await numbers.first().fill(fmtNumber(first.answer))
  await numbers.last().fill(fmtNumber(second.answer + (second.tolerance || 0) + 1))
  await submitted('wrong')
  await find('#answer input[readonly]').waitFor()
  assert.equal(await numbers.first().isEditable(), false)
  assert.equal(await numbers.last().isEditable(), true)
  await check('partial')
  await numbers.last().fill(fmtNumber(second.answer))
  await solve(paired, 0, 1)
  await next(radio)

  const wrong = radio.options.findIndex((_, index) => !keys[radio.id].correct.includes(index))
  await choose(wrong)
  await submitted('wrong')
  await find('.option.rejected input:disabled').waitFor()
  await click('[data-ask]')
  await click('[data-cancel]')
  await click('[data-ask]')
  const reveal = await submitted('skipped', '[data-skip]', 'task/skip')
  assert.equal(reveal.revealed.solution, keys[radio.id].solution)
  assert.equal(reveal.state.xp, 0)
  expected.set(radio.id, { status: 'skipped', xp: 0 })
  await find('.worked[open] .rich').waitFor()
  await check('skipped')
  await practice('skipped')
  await next(graph)

  await student.waitForFunction(count => {
    const diagrams = [...document.querySelectorAll('#answer .graphs img')]
    return diagrams.length === count && diagrams.every(img => img.naturalWidth > 0)
  }, graph.options.length)
  await choose(keys[graph.id].correct[0])
  await solve(graph)
  await next(multiple)

  const [one, ...rest] = keys[multiple.id].correct
  await choose(one)
  await submitted('wrong')
  await find('.feedback').waitFor()
  assert.equal(await find('#answer input[type=checkbox]:checked').count(), 1)
  for (const option of rest) await choose(option)
  await solve(multiple, 0, 1)
  await click('[data-next]')
  await find('.hwsummary').waitFor()
  const total = [...expected.values()].reduce((sum, row) => sum + row.xp, 0)
  const max = tasks.reduce((sum, task) => sum + taskMaxXp(task, course), 0)
  assert.equal(await find('.results .pick.correct').count(), tasks.length - 1)
  assert.ok((await find('.hwsummary p').innerText()).startsWith(total + ' из ' + max + ' XP'))
  await check('summary')
  await instrument(student, inspect)
  await click('.globalnav [data-go=progress]')
  assert.equal(await find('.progress-view h1').innerText(), total + ' XP')
  await check('progress')

  // The same task occurs in two assignments. Practice and repeated visits must not award XP.
  const { rows } = await server.pool.query(
    'SELECT task_id, status, xp FROM task_state WHERE course_id=$1', [course.id])
  assert.equal(rows.length, tasks.length)
  assert.deepEqual(new Map(rows.map(({ task_id, status, xp }) => [task_id, { status, xp }])), expected)
}
