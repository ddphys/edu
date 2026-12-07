import { greekNames } from './check.js'

const key = (label, insert = label) => ({ label, insert, tooltip: label })
const commands = [
  ['←', 'moveToPreviousChar'], ['→', 'moveToNextChar'], ['⌫', 'deleteBackward'],
  ['↶', 'undo'], ['Очистить', 'deleteAll'], ['Проверить', 'commit'],
].map(([label, command]) => ({ label, command, tooltip: label }))

const greek = [...'αβγδεζηθικλμνξοπρστυφχψω'].map((label, i) => key(label, '\\' + greekNames[i]))
const upperGreek = greek.map(({ label, insert }) => key(label.toUpperCase(), '\\' + insert[1].toUpperCase() + insert.slice(2)))
const mechanics = [
  ...'g m M h H l L R r t T v'.split(' ').map((s) => key(s)), key('v₀', 'v_0'),
  ...'u a F N k x y s S p'.split(' ').map((s) => key(s)),
  ...['α', 'β', 'φ', 'μ', 'τ', 'ω', 'ρ'].map((s) => greek.find((k) => k.label === s)),
  key('m₁', 'm_1'), key('m₂', 'm_2'),
]
const functions = [
  ['Дробь', '\\frac{#@}{#?}'], ['√', '\\sqrt{#0}'], ['ⁿ√', '\\sqrt[#?]{#?}'],
  ['x²', '^{2}'], ['xⁿ', '^{#?}'], ['Индекс', '_{#?}'], ['( )', '\\left(#0\\right)'],
  ['sin', '\\sin'], ['cos', '\\cos'], ['tg', '\\operatorname{tg}'], ['ctg', '\\operatorname{ctg}'], ['π', '\\pi'],
].map(([label, insert]) => key(label, insert))
const digits = [...'1234567890'].map((s) => key(s)).concat([key(',', '{,}'), key('+'), key('−', '-'), key('·', '\\cdot')])

export const layouts = [
  ['Буквы', mechanics], ['Функции', functions], ['123', digits],
  ['abc', [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((s) => key(s)).concat(greek, upperGreek)],
].map(([label, symbols]) => ({ label, displayEditToolbar: false, rows: [symbols, commands] }))

// Полный список сокращений при наборе с клавиатуры. Стандартный набор MathLive
// заменяется целиком: в нём gt → >, lt → <, sh и ch → гиперболические функции,
// dt → дифференциал, kg → единица измерения, а в физике это произведения букв.
export const shortcuts = Object.fromEntries([
  ...greek.map(({ insert }) => [insert.slice(1), insert]),
  ['sqrt', '\\sqrt{#?}'],
  ...['sin', 'cos', 'tan', 'cot'].map((fn) => [fn, '\\' + fn]),
  ['tg', '\\operatorname{tg}'], ['ctg', '\\operatorname{ctg}'],
])
