import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { MathfieldElement } from 'mathlive'
import 'mathlive/fonts.css'
import MathText from '../../components/Math.jsx'
import { emptyFraction } from './index.js'
import { layouts, shortcuts } from './keyboard.js'
import './formula.css'

MathfieldElement.fontsDirectory = null // @font-face подключён из npm-пакета выше
MathfieldElement.soundsDirectory = null
MathfieldElement.decimalSeparator = ','

function spokenLhs(lhs) {
  return lhs.replace(/_\{?(\d+)\}?/g, (_, digits) => [...digits].map((d) => '₀₁₂₃₄₅₆₇₈₉'[d]).join(''))
}

export default function FormulaField({ lhs, input, setInput, focusOnLoad }) {
  const field = useRef(null)
  const panel = useRef(null)
  const entry = useRef(null)
  const initial = useRef(input)
  const [open, setOpen] = useState(false)
  const mobile = window.matchMedia('(pointer: coarse)').matches
  // MathLive рассылает часть input-событий по таймеру. При быстром Enter
  // форма должна получить уже видимую формулу, включая последний символ.
  const syncBeforeSubmit = useEffectEvent(() => {
    const value = field.current.value
    if (value !== input) flushSync(() => setInput(value))
  })
  const show = () => {
    const keyboard = window.mathVirtualKeyboard
    if (keyboard.container !== panel.current || !keyboard.visible) {
      keyboard.hide()
      keyboard.container = panel.current
      keyboard.layouts = layouts
      keyboard.show({ animate: false })
    }
    setOpen(true)
  }
  const hide = () => {
    if (window.mathVirtualKeyboard.container === panel.current) window.mathVirtualKeyboard.hide()
    setOpen(false)
  }
  useEffect(() => {
    const mf = field.current
    const form = mf.closest('form')
    const host = panel.current
    const keyboard = window.mathVirtualKeyboard
    mf.menuItems = []
    mf.inlineShortcuts = { ...mf.inlineShortcuts, ...shortcuts }
    mf.setValue(initial.current, { silenceNotifications: true })
    function selectNumerator() {
      if (mf.value === emptyFraction) {
        mf.position = 0
        mf.executeCommand('moveToNextPlaceholder')
      }
    }
    // Первый клик в середину дроби иначе ставит курсор после дробной черты.
    let first = true
    const focus = () => {
      show()
      if (first) {
        first = false
        requestAnimationFrame(() => { if (mf.isConnected) selectNumerator() })
      }
    }
    const commit = (e) => {
      if ((e.inputType || e.data) !== 'insertLineBreak') return
      e.preventDefault()
      const submit = form?.querySelector('button[type=submit]')
      if (submit && !submit.disabled) form.requestSubmit(submit)
    }
    const outside = (e) => {
      const path = e.composedPath()
      if (!path.includes(entry.current) && !path.includes(host)) hide()
    }
    const sync = () => {
      syncBeforeSubmit()
      if (window.matchMedia('(pointer: coarse)').matches) hide()
    }
    form?.addEventListener('submit', sync, true)
    mf.addEventListener('focus', focus)
    mf.addEventListener('beforeinput', commit)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    if (focusOnLoad) mf.focus()
    return () => {
      form?.removeEventListener('submit', sync, true)
      mf.removeEventListener('focus', focus)
      mf.removeEventListener('beforeinput', commit)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      if (keyboard.container === host) {
        keyboard.hide()
        keyboard.container = null
      }
    }
  }, [focusOnLoad])
  useEffect(() => {
    if (!open) return
    const revealField = () => {
      if (!window.matchMedia('(pointer: coarse)').matches) return
      const bottom = field.current.getBoundingClientRect().bottom
      const top = panel.current.getBoundingClientRect().top
      if (bottom > top - 12) window.scrollBy(0, bottom - top + 12)
    }
    const observer = new ResizeObserver(revealField)
    observer.observe(panel.current)
    revealField()
    return () => observer.disconnect()
  }, [open])
  // У анимированной карточки свой контекст позиционирования. На телефоне
  // крепим панель к окну, чтобы она оставалась на месте и во время анимации.
  const keyboardPanel = <div className="formula-panel" ref={panel} hidden={!open} />
  return (
    <div className="formula-entry" ref={entry} data-panel-open={open}>
      <div className="formula-line">
        <MathText text={'$' + lhs + ' =$'} />
        <math-field ref={field} aria-label={'Ответ: ' + spokenLhs(lhs) + ' равно'} math-virtual-keyboard-policy="manual"
          onClick={show}
          onInput={(e) => { if (e.currentTarget.value !== input) setInput(e.currentTarget.value) }} />
        <button type="button" className="quiet" aria-expanded={open}
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => { if (open) hide(); else { field.current.focus(); show() } }}>Панель символов</button>
      </div>
      {mobile ? createPortal(keyboardPanel, document.body) : keyboardPanel}
    </div>
  )
}
