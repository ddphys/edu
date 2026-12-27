// Each task combines a scenario template with random mirroring and an incline angle.
// Define answers, text and buttons here. Keep rendering in draw/.
// Tests and the automated walkthrough use these functions without React.
import { situationById } from './scenes/index.js'

// Step 1 selects the friction type.
export const TYPES = [
  { code: 'rest', label: 'Покоя', heading: 'это трение покоя' },
  { code: 'slide', label: 'Скольжения', heading: 'это трение скольжения' },
  { code: 'none', label: 'Трения нет', heading: 'трения здесь нет' },
  { code: 'unknown', label: 'Не определить без расчёта', heading: 'без расчёта не определить' },
]
export const typeOf = (code) => TYPES.find((t) => t.code === code)

// The engine selects the angle variant. It affects only the drawing.
export const ANGLES = [22, 28, 34]

const FLIP = { left: 'right', right: 'left' }
export const flipDir = (dir) => FLIP[dir] ?? dir

// Swap left and right in mirrored text.
const words = (mirror) => ({ right: mirror ? 'влево' : 'вправо', left: mirror ? 'вправо' : 'влево' })

// Only static and sliding friction require step 2 (direction).
export const needsDirection = (type) => type === 'rest' || type === 'slide'

// Inclines have several angle variants. Tables and walls have one.
export const variantsOf = (sit) => (sit.surface === 'incline' ? ANGLES.length : 1)

// Mirroring swaps sides for tables and walls and reverses the incline.
// Only left and right answers on a table swap. Up and down stay the same.
export const canMirror = () => true

// Complete task data for display and grading
export function describe(sit, { mirror = false, variant = 0 } = {}) {
  const h = words(mirror)
  const dir = sit.surface === 'table' && mirror && sit.dir ? flipDir(sit.dir) : (sit.dir ?? null)
  return {
    id: sit.id,
    level: sit.level,
    surface: sit.surface,
    mirror,
    variant,
    angle: sit.surface === 'incline' ? ANGLES[variant % ANGLES.length] : null,
    text: sit.text(h),
    ask: `Сила трения на ${sit.body} со стороны ${sit.support}`,
    body: sit.body,
    support: sit.support,
    figure: sit.figure,
    type: sit.type,
    dir,
    why: sit.why(h),
    motion: sit.motion(h),
  }
}

// Build a task from the series slot { id, mirror, variant }.
export const instanceOf = (slot) => describe(situationById(slot.id), slot)

// Step 2 offers left or right on a table, uphill or downhill on an incline and up or down on a wall.
// Mirroring changes the arrow icon and preserves the button order.
export function dirOptions(inst) {
  if (inst.surface === 'table')
    return [
      { code: 'left', label: 'Влево', icon: '←', iconFirst: true, words: 'влево' },
      { code: 'right', label: 'Вправо', icon: '→', iconFirst: false, words: 'вправо' },
    ]
  if (inst.surface === 'incline')
    return [
      { code: 'up', label: 'Вверх по склону', icon: inst.mirror ? '↖' : '↗', iconFirst: true, words: 'вверх по склону' },
      { code: 'down', label: 'Вниз по склону', icon: inst.mirror ? '↘' : '↙', iconFirst: true, words: 'вниз по склону' },
    ]
  return [
    { code: 'up', label: 'Вверх', icon: '↑', iconFirst: true, words: 'вверх' },
    { code: 'down', label: 'Вниз', icon: '↓', iconFirst: true, words: 'вниз' },
  ]
}

export const dirWords = (inst, dir) => dirOptions(inst).find((o) => o.code === dir)?.words ?? ''

// Check the student's type from step 1 and dir from step 2 when required.
export function checkType(inst, type) {
  return type === inst.type
}
export function checkDir(inst, dir) {
  return dir === inst.dir
}
// The answer key returns { type, dir }. Omit dir for none and unknown.
export const correctAnswer = (inst) => (needsDirection(inst.type) ? { type: inst.type, dir: inst.dir } : { type: inst.type })

// Build the help steps using the shared algorithm in the trainer plan.
export function explainSteps(inst) {
  const { body, support } = inst
  const Body = body[0].toUpperCase() + body.slice(1)
  const dirText = inst.dir ? dirWords(inst, inst.dir) : ''
  const steps = [`${Body} касается только ${support} — трение только со стороны ${support}.`]
  if (inst.type === 'slide') steps.push(`${Body} проскальзывает относительно ${support} → трение скольжения.`)
  else steps.push(`Проскальзывания нет: ${body} неподвижен относительно ${support} → трение покоя или его нет.`)
  steps.push(inst.motion)
  if (inst.type === 'slide') steps.push(`Трение скольжения — против относительной скорости: **${dirText}**.`)
  else if (inst.type === 'rest') steps.push(`Трение покоя — против того, куда ${body} поехал бы без трения: **${dirText}**.`)
  else if (inst.type === 'none') steps.push('Скользить телу не к чему, трение покоя не нужно → **трения нет**.')
  else steps.push('Ответ зависит от числа, которого мы не знаем → **без расчёта не определить**.')
  return steps
}

// The review heading reflects the failed stage, 'type' or 'dir'.
export function reviewHeading(inst, { ok, stage = 'type' }) {
  const withDir = inst.dir !== null
  if (ok) return `Верно: ${withDir ? `${typeOf(inst.type).heading}, ${dirWords(inst, inst.dir)}` : typeOf(inst.type).heading}`
  if (stage === 'dir') return `Не совсем: трение — ${dirWords(inst, inst.dir)}`
  return `Не совсем: ${typeOf(inst.type).heading}${withDir ? `, ${dirWords(inst, inst.dir)}` : ''}`
}
