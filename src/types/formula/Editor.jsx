import { Area, Text, useDraftText } from '../../admin/fields.jsx'
import MathText from '../../components/Math.jsx'

// Пока JSON не дописан, сохраняем исходный текст в черновике. validate() укажет
// на ошибку, а переключение на другую задачу не уничтожит незавершённый ввод.
function jsonValue(text) {
  try { return JSON.parse(text) } catch { return text }
}
const format = (value) => typeof value === 'string' ? value : JSON.stringify(value, null, 2)

function JsonArea({ value, onChange, ...props }) {
  const [text, setText, commit] = useDraftText(value, format)
  const edit = (raw) => {
    setText(raw)
    const next = jsonValue(raw)
    commit(next)
    onChange(next)
  }
  return <Area {...props} value={text} onChange={edit} />
}

export default function FormulaEditor({ task, change, path }) {
  const set = (name, value) => change((t) => { t[name] = value })
  return (
    <div className="adm-type">
      <Text label="Искомая величина (LaTeX)" path={path + '/lhs'} value={task.lhs} onChange={(v) => set('lhs', v)} placeholder="v_0" />
      <Area label="Эталон (LaTeX)" path={path + '/answer'} value={task.answer} onChange={(v) => set('answer', v)} rows={2} />
      <JsonArea label="Области переменных (JSON)" path={path + '/vars'} value={task.vars} onChange={(v) => set('vars', v)} />
      <JsonArea label="Типичные ошибки и пояснения (JSON)" path={path + '/mistakes'} value={task.mistakes} onChange={(v) => set('mistakes', v)} />
      <MathText text={'$' + (task.lhs || '?') + ' = ' + (task.answer || '?') + '$'} />
      {Array.isArray(task.mistakes) && task.mistakes.map((m, i) => m?.answer && (
        <MathText key={i} text={'$' + task.lhs + ' = ' + m.answer + '$ — ' + (m.note ?? '')} />
      ))}
    </div>
  )
}
