import { areas } from './items.mjs'

export const size = areas.length * 3

export function start(mode) {
  return { mode, position: 0, answers: Array(size).fill(undefined) }
}

export function branch(area, first, second) {
  const pair = [first, second]
  if (pair.some(reply => reply?.unsure)) return ['basis', 'Вы отметили сомнение. Разберём один шаг.']
  if (pair.some((reply, i) => reply?.choice != null && reply.choice !== (i ? area.second : area.first).key)) {
    return ['basis', 'Есть ошибка в первых двух ответах. Проверим один шаг.']
  }
  if (pair.some(reply => reply?.choice == null)) return ['fixed', 'Есть пропуск. Возьмём вопрос из смешанной проверки.']
  return ['transfer', 'Оба ответа верны и без отметки сомнения. Примените знания в новой ситуации.']
}

export function at(run, i) {
  const grouped = run.mode === 'branch'
  const area = areas[grouped ? Math.floor(i / 3) : i % areas.length]
  const slot = grouped ? i % 3 : Math.floor(i / areas.length)
  const [kind, reason] = grouped && slot === 2
    ? branch(area, run.answers[i - 2], run.answers[i - 1])
    : [['first', ''], ['second', ''], ['fixed', '']][slot]
  return { area, kind, reason, question: area[kind], reply: run.answers[i], index: i }
}

export function frontier(run) {
  const gap = run.answers.indexOf(undefined)
  return gap === -1 ? size : gap
}

export function record(run, choice, unsure = false) {
  const i = run.position
  if (i >= size || i > frontier(run)) throw new RangeError('Unreachable question')
  if (choice !== null && (!Number.isInteger(choice) || !at(run, i).question.options[choice])) {
    throw new RangeError('Invalid option')
  }
  const last = i - i % 3 + 2
  const mayReroute = run.mode === 'branch' && last !== i && run.answers[last] !== undefined
  const previous = mayReroute && at(run, last).kind
  run.answers[i] = { choice, unsure: choice !== null && Boolean(unsure) }
  if (mayReroute && previous !== at(run, last).kind) {
    run.answers[last] = undefined
    return true
  }
  return false
}

export function jump(run, target) {
  if (run.position >= size || !Number.isInteger(target) || target < 0 || target > frontier(run)) return
  run.position = target
}

export function report(run) {
  if (frontier(run) !== size || run.position !== size) throw new Error('Unfinished attempt')
  const rows = run.answers.map((reply, i) => {
    const row = at(run, i)
    const result = reply.choice === null ? 'skipped' : reply.choice === row.question.key ? 'correct' : 'missed'
    return { ...row, result }
  })
  return areas.map(area => {
    const entries = rows.filter(row => row.area === area)
    const missed = entries.filter(row => row.result === 'missed')
    const skipped = entries.filter(row => row.result === 'skipped')
    const unsure = entries.filter(row => row.reply.unsure)
    const focus = missed[0] ?? unsure[0] ?? skipped[0]
    const advice = skipped.length === entries.length ? null : focus ?
      { index: focus.index, action: focus.result === 'missed' ? 'Проверьте решение' :
          focus.reply.unsure ? 'Вернитесь к сомнению' : 'Попробуйте пропущенное задание',
        text: focus.question.practice } :
      { index: null, action: 'Все три ответа верны. Попробуйте ещё', text: area.extension }
    return { area, entries, advice, correct: entries.length - missed.length - skipped.length,
      missed: missed.length, skipped: skipped.length, unsure: unsure.length }
  })
}
