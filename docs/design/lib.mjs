// Shared mockup code. Fonts and formulas are inlined so each mockup opens offline.
import { readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import katex from 'katex'

const here = dirname(fileURLToPath(import.meta.url))
const modules = [join(here, 'node_modules'), join(here, '../../node_modules')]
const find = (p) => {
  const hit = modules.map((m) => join(m, p)).find(existsSync)
  if (!hit) throw new Error(`Не найден ${p}: выполните npm install в ${here}`)
  return hit
}
const b64 = (p) => readFileSync(p).toString('base64')

export const root = process.env.EDU_ROOT ?? join(here, '../..')
const read = (p) => JSON.parse(readFileSync(join(root, 'public/content', p), 'utf8'))
export const course = read('courses/physics-olymp-10-11/course.json')
const answers = read('courses/physics-olymp-10-11/answers.json').tasks
export const lessons = course.lessons.map((l) => ({
  ...l,
  tasks: l.tasks.flatMap((t) => t.tasks ?? [t]).map((t) => ({ ...t, ...answers[t.id] })),
}))
export const task = (id) => lessons.flatMap((l) => l.tasks).find((t) => t.id === id)

export const tex = (s, display = false) => katex.renderToString(s, { displayMode: display, throwOnError: true, output: 'html' })
// Course markup: paragraphs, $...$ and $$...$$.
export const md = (s) => {
  const math = []
  const keep = (html) => `\u0000${math.push(html) - 1}\u0000`
  return s
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, m) => keep(tex(m, true)))
    .replace(/\$([^$]+?)\$/g, (_, m) => keep(tex(m)))
    .split(/\n{2,}/)
    .filter((p) => p.trim())
    .map((p) => `<p>${p.trim().replace(/\u0000(\d+)\u0000/g, (_, i) => math[+i])}</p>`)
    .join('')
}

const RANGES = {
  cyrillic: 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116',
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
}
const FONTS = {
  golos: ['Golos', 'golos-text'],
  literata: ['Literata', 'literata'],
  mono: ['JBMono', 'jetbrains-mono'],
  onest: ['Onest', 'onest'],
  unbounded: ['Unbounded', 'unbounded'],
}
export const fontCss = (...keys) =>
  keys
    .flatMap((k) => {
      const [family, pkg] = FONTS[k]
      return Object.entries(RANGES).map(([subset, range]) => {
        const file = find(`@fontsource-variable/${pkg}/files/${pkg}-${subset}-wght-normal.woff2`)
        return `@font-face{font-family:'${family}';font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,${b64(file)}) format('woff2');unicode-range:${range}}`
      })
    })
    .join('')

// Only the KaTeX faces these problems use.
const KATEX_FONTS = ['Main-Regular', 'Main-Italic', 'Main-Bold', 'Math-Italic', 'Size1-Regular', 'Size2-Regular', 'Size3-Regular', 'Size4-Regular']
export const katexCss = () => {
  const dist = dirname(find('katex/dist/katex.min.css'))
  return readFileSync(join(dist, 'katex.min.css'), 'utf8').replace(/@font-face\{[^}]*\}/g, (rule) => {
    const name = rule.match(/fonts\/KaTeX_([A-Za-z0-9-]+)\.woff2/)?.[1]
    if (!KATEX_FONTS.includes(name)) return ''
    return rule.replace(/src:[^}]*/, `src:url(data:font/woff2;base64,${b64(join(dist, 'fonts', `KaTeX_${name}.woff2`))}) format('woff2')`)
  })
}

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Draft explanations for wrong answers. NEW teaching material: the site may use it only with teacher consent.
export const WRONG = {
  l1t1: {
    4: 'Четыре это коэффициент при t². В законе движения перед t² стоит половина ускорения.',
    '-6': 'Минус шесть это начальная скорость, она стоит перед t. Ускорение прячется в слагаемом с t².',
    2: 'Два это начальная координата x₀. Ускорение связано только со слагаемым с t².',
    '-8': 'Модуль найден верно. Проверьте знак: перед 4t² стоит плюс.',
    other: 'Сравните своё число с коэффициентом при t² в условии. Как он связан с ускорением?',
  },
  l1t2: {
    6: 'Модуль верный, потерян знак. Скорость направлена против оси x.',
    other: 'Начальная скорость стоит в законе движения перед первой степенью t.',
  },
  l1t3: {
    50: 'Не хватает половины: при старте из покоя s = at²/2.',
    10: 'Это скорость к пятой секунде, а нужен путь.',
    other: 'Начальная скорость равна нулю. Какое слагаемое закона движения остаётся?',
  },
}

// Checked answer field. Each variant styles it through the classes.
export const answerForm = (id, { button = 'Проверить', unit = '', placeholder = 'Ваш ответ' } = {}) => {
  const t = task(id)
  return `<form class="answer" data-task="${id}" data-answer="${t.answer}" data-wrong="${esc(JSON.stringify(WRONG[id] ?? {}))}" novalidate>
  <label class="answer__field"><span class="sr">${placeholder}</span><input id="in-${id}" inputmode="decimal" autocomplete="off" placeholder="${placeholder}">${unit ? `<span class="answer__unit">${unit}</span>` : ''}</label>
  <button class="btn btn--main">${button}</button>
  <p class="answer__fb" role="status" hidden></p>
</form>`
}
export const hints = (id, label = 'Подсказка') => {
  const t = task(id)
  return `<div class="hints" data-hints>
  ${t.hints.map((h, i) => `<div class="hint" hidden><b>Подсказка ${i + 1}</b>${md(h)}</div>`).join('')}
  <div class="help-row"><button type="button" class="btn btn--quiet" data-hint>${label}</button><button type="button" class="btn btn--quiet" data-solve>Показать разбор</button></div>
  <div class="solution" data-solution hidden><b>Разбор преподавателя</b>${md(t.solution)}</div>
</div>`
}

const ENGINE = `
(() => {
  const root = document.documentElement
  const num = (s) => Number(String(s).trim().replace(/[−–—]/g, '-').replace(',', '.'))
  const screens = [...document.querySelectorAll('[data-screen]')]
  const show = (id) => {
    if (!screens.some((s) => s.dataset.screen === id)) id = screens[0]?.dataset.screen
    screens.forEach((s) => (s.hidden = s.dataset.screen !== id))
    document.querySelectorAll('[data-go]').forEach((a) => a.classList.toggle('on', a.dataset.go === id))
    document.body.dataset.at = id
    scrollTo(0, 0)
    document.dispatchEvent(new CustomEvent('screen', { detail: id }))
  }
  document.addEventListener('click', (e) => {
    const go = e.target.closest('[data-go]')
    if (go) { e.preventDefault(); show(go.dataset.go) }
    const jump = e.target.closest('[data-jump]')
    if (jump) { e.preventDefault(); document.getElementById(jump.dataset.jump)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
    if (e.target.closest('[data-theme-toggle]')) {
      const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
      root.dataset.theme = dark ? 'light' : 'dark'
    }
    const box = e.target.closest('[data-hints]')
    if (box && e.target.closest('[data-hint]')) {
      const next = box.querySelector('.hint[hidden]')
      if (next) next.hidden = false
      if (!box.querySelector('.hint[hidden]')) e.target.closest('[data-hint]').disabled = true
      box.closest('[data-problem]')?.setAttribute('data-helped', '')
    }
    if (box && e.target.closest('[data-solve]')) {
      box.querySelector('[data-solution]').hidden = false
      box.closest('[data-problem]')?.setAttribute('data-helped', '')
    }
  })
  document.addEventListener('submit', (e) => {
    e.preventDefault()
    const f = e.target.closest('form[data-task]')
    if (!f) return
    const input = f.querySelector('input'), fb = f.querySelector('.answer__fb')
    const box = f.closest('[data-problem]') ?? f
    const v = num(input.value)
    fb.hidden = false
    if (!input.value.trim() || Number.isNaN(v)) { box.dataset.state = 'empty'; fb.textContent = 'Введите число, например 2,5 или −3.'; return }
    const ok = Math.abs(v - Number(f.dataset.answer)) < 1e-9
    box.dataset.state = ok ? 'ok' : 'wrong'
    const wrong = JSON.parse(f.dataset.wrong || '{}')
    fb.textContent = ok ? (box.hasAttribute('data-helped') ? 'Верно. Засчитано с подсказкой.' : 'Верно, и без подсказок.') : (wrong[String(v)] ?? wrong.other ?? 'Пока нет.')
    document.dispatchEvent(new CustomEvent('answered', { detail: { id: f.dataset.task, ok, value: v } }))
  })
  addEventListener('hashchange', () => show(location.hash.slice(1)))
  show(location.hash.slice(1) || window.__start || '')
})()
`

const BASE = `
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font-size:16px;line-height:1.55;-webkit-font-smoothing:antialiased}
[hidden]{display:none!important}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
a{color:inherit}
button,input{font:inherit;color:inherit}
button{cursor:pointer}
button:disabled{opacity:.45;cursor:default}
:focus-visible{outline:3px solid var(--focus,#2f54eb);outline-offset:2px}
h1,h2,h3{text-wrap:balance;margin:0;line-height:1.15}
p{margin:.5em 0}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 20px;border:0;border-radius:var(--r,10px);background:none;font-weight:600;text-decoration:none}
.answer{display:flex;flex-wrap:wrap;gap:10px;align-items:stretch;margin:18px 0 8px}
.answer__field{display:flex;align-items:center;flex:1 1 180px;max-width:320px;gap:8px}
.answer input{width:100%;min-height:48px;padding:0 14px;border-radius:var(--r,10px);border:2px solid var(--line);background:var(--field,#fff);font-size:18px;font-variant-numeric:tabular-nums}
.answer__unit{white-space:nowrap}
.answer__fb{flex-basis:100%;margin:4px 0 0;font-weight:500}
.help-row{display:flex;gap:4px;flex-wrap:wrap;margin-left:-12px}
.btn--quiet{padding:0 12px;color:var(--muted);font-weight:500;text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:1px}
.katex{font-size:1.08em}
.katex-display{overflow-x:auto;overflow-y:hidden;padding:2px 0}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
`

export const page = ({ title, fonts, css, body, script = '' }) => `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${fontCss(...fonts)}${katexCss()}${BASE}${css}</style>
</head>
<body>
${body}
<script>;${script};
${ENGINE}</script>
</body>
</html>
`

// Theme tokens: follow the device, with a manual toggle. `first` names the default palette.
export const theme = (light, dark, first = 'light') => {
  const a = first === 'light' ? light : dark
  const b = first === 'light' ? dark : light
  const other = first === 'light' ? 'dark' : 'light'
  return `:root{${a};color-scheme:${first}}
@media (prefers-color-scheme:${other}){:root:not([data-theme=${first}]){${b};color-scheme:${other}}}
:root[data-theme=${other}]{${b};color-scheme:${other}}`
}
