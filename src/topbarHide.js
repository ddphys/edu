// Шапка сайта на телефоне уходит вверх, когда ученик листает страницу вниз, и возвращается
// от короткого движения вверх. В начале страницы, на компьютере, при открытом меню и при фокусе
// в шапке она видна всегда. Программная прокрутка (переход к задаче, фокус в поле ответа,
// открытие клавиатуры, поворот) намерением не считается и состояние не меняет.
// Задача U01 из docs/review/BACKLOG.md, проверки — в матрице там же.
import { useEffect, useState } from 'react'

// Ширина, на которой шапка прячется. Совпадает с мобильной вёрсткой в styles.css
export const MOBILE = '(max-width: 700px)'
// Стартовые пороги для пробы: сколько пикселей пролистать вниз, чтобы спрятать, и вверх, чтобы вернуть
export const DOWN = 24
export const UP = 10

// Чистая логика без браузера — её проверяют тесты (tests/topbar.test.js).
// step(y, { top, max }): y — прокрутка страницы, top — граница «начала страницы» (высота шапки),
// max — нижний край прокрутки. Возвращает, спрятана ли шапка
export function createTracker({ down = DOWN, up = UP } = {}) {
  let last = null
  let dir = 0
  let run = 0
  let hidden = false
  return {
    step(y, { top = 0, max = Infinity } = {}) {
      // Пружина iOS за краями страницы даёт y < 0 или y > max — это не движение ученика
      const at = Math.min(Math.max(y, 0), Math.max(max, 0))
      if (at <= top) {
        // В начале страницы шапка всегда видна, отсчёт «вниз» начнётся от её нижнего края
        last = top
        dir = 0
        run = 0
        hidden = false
        return hidden
      }
      if (last === null) last = at
      const d = at - last
      last = at
      if (d === 0) return hidden
      const s = Math.sign(d)
      // Смена направления обнуляет накопленный путь: дрожание ±2 px не доходит до порогов
      if (s !== dir) {
        dir = s
        run = 0
      }
      run += Math.abs(d)
      if (dir > 0 && !hidden && run >= down) hidden = true
      else if (dir < 0 && hidden && run >= up) hidden = false
      return hidden
    },
    // Запомнить положение, не меняя состояния: после программной прокрутки отсчёт начнётся заново
    hold(y) {
      last = y
      dir = 0
      run = 0
    },
    show(y) {
      last = y
      dir = 0
      run = 0
      hidden = false
    },
    get hidden() {
      return hidden
    },
  }
}

// Окно «тишины»: пока оно не кончилось, прокрутка считается программной.
// Каждый новый кадр прокрутки продлевает окно на чуть-чуть, чтобы дождаться конца плавного перехода,
// но не дольше потолка — иначе ученик, сразу взявшийся за страницу, не увидит реакции
let quietUntil = 0
let quietCap = 0
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

// Вызвать перед программной прокруткой (scrollIntoView, scrollBy, переход к задаче)
export function holdTopbar(ms = 1000) {
  const t = now()
  quietUntil = Math.max(quietUntil, t + ms)
  quietCap = Math.max(quietCap, t + ms + 1000)
}

const isField = (el) => el?.matches?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]')

// Хук для App: возвращает, спрятана ли шапка сейчас
export function useTopbarAutoHide() {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia(MOBILE)
    const tracker = createTracker()
    const bar = () => document.querySelector('.topbar')
    let focusInBar = false
    let frame = 0

    const sync = () => setHidden(tracker.hidden && !focusInBar)
    const tick = () => {
      frame = 0
      const y = window.scrollY
      const el = bar()
      if (!mq.matches || !el) {
        tracker.show(y)
        return sync()
      }
      const t = now()
      if (t < quietUntil) {
        quietUntil = Math.min(Math.max(quietUntil, t + 120), quietCap)
        tracker.hold(y)
        return
      }
      tracker.step(y, { top: el.offsetHeight, max: document.documentElement.scrollHeight - window.innerHeight })
      sync()
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(tick)
    }
    // Поворот, смена высоты окна браузера и экранная клавиатура двигают страницу сами
    const onResize = () => {
      holdTopbar(400)
      tracker.hold(window.scrollY)
    }
    const onMq = () => {
      tracker.show(window.scrollY)
      sync()
    }
    // Фокус: браузер сам докручивает к полю, а в поле ответа ещё и открывается клавиатура.
    // Фокус внутри шапки (Tab с клавиатуры) держит её видимой
    const onFocusIn = (e) => {
      holdTopbar(isField(e.target) ? 700 : 300)
      focusInBar = Boolean(bar()?.contains(e.target))
      sync()
    }
    const onFocusOut = (e) => {
      if (!focusInBar) return
      focusInBar = Boolean(e.relatedTarget && bar()?.contains(e.relatedTarget))
      sync()
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    window.visualViewport?.addEventListener('resize', onResize)
    mq.addEventListener?.('change', onMq)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      window.visualViewport?.removeEventListener('resize', onResize)
      mq.removeEventListener?.('change', onMq)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
    }
  }, [])
  return hidden
}
