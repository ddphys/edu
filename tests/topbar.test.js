import { describe, expect, it } from 'vitest'
import { DOWN, UP, createTracker } from '../src/topbarHide.js'

// Шапка высотой 73 px, страница прокручивается до 3000 px (как ДЗ на телефоне 390 × 844)
const page = { top: 73, max: 3000 }

// Проходит путь по точкам и возвращает состояние после каждой
function walk(tracker, points) {
  return points.map((y) => tracker.step(y, page))
}

describe('мобильная шапка: когда прятать и возвращать (U01)', () => {
  it('стартовые пороги — 24 px вниз и 10 px вверх', () => {
    expect([DOWN, UP]).toEqual([24, 10])
  })

  it('уходит после 280 px вниз от начала страницы', () => {
    const t = createTracker()
    expect(walk(t, [0, 40, 80, 120, 200, 280]).at(-1)).toBe(true)
  })

  it('в начале страницы видна, путь вниз считается от нижнего края шапки', () => {
    const t = createTracker()
    // До 73 px — это начало страницы, ещё 20 px вниз меньше порога
    expect(walk(t, [0, 50, 73, 93])).toEqual([false, false, false, false])
    expect(t.step(97, page)).toBe(true)
  })

  it('дрожание ±2 px не переключает шапку ни в одну сторону', () => {
    const hidden = createTracker()
    walk(hidden, [0, 300, 1500])
    expect(walk(hidden, [1502, 1500, 1502, 1500, 1498, 1500, 1498]).every(Boolean)).toBe(true)

    const shown = createTracker()
    walk(shown, [0, 300, 1500, 1480])
    expect(shown.hidden).toBe(false)
    expect(walk(shown, [1482, 1480, 1482, 1480, 1482]).some(Boolean)).toBe(false)
  })

  it('после дрожания короткое движение вверх на 12–18 px показывает шапку', () => {
    for (const up of [12, 15, 18]) {
      const t = createTracker()
      walk(t, [0, 300, 1500, 1502, 1500, 1502])
      expect(t.step(1502 - up, page)).toBe(false)
    }
  })

  it('9 px вверх ещё мало, следующий пиксель уже возвращает', () => {
    const t = createTracker()
    walk(t, [0, 300, 1500])
    expect(t.step(1491, page)).toBe(true)
    expect(t.step(1490, page)).toBe(false)
  })

  it('после возврата снова уходит только через 24 px вниз', () => {
    const t = createTracker()
    walk(t, [0, 300, 1500, 1480])
    expect(t.step(1500, page)).toBe(false)
    expect(t.step(1504, page)).toBe(true)
  })

  it('пружина iOS за верхним краем показывает шапку, за нижним — ничего не меняет', () => {
    const top = createTracker()
    walk(top, [0, 300])
    expect(top.step(-40, page)).toBe(false)

    const bottom = createTracker()
    walk(bottom, [0, 300, 2990, 3000])
    expect(walk(bottom, [3040, 3060, 3020, 3000]).every(Boolean)).toBe(true)
  })

  it('программная прокрутка (hold) не меняет состояние и обнуляет отсчёт', () => {
    const t = createTracker()
    walk(t, [0, 300, 1500])
    // Переход к задаче выше по странице: шапка остаётся спрятанной
    t.hold(600)
    expect(t.hidden).toBe(true)
    // Отсчёт идёт от новой точки: 9 px вверх ещё мало
    expect(t.step(591, page)).toBe(true)
    expect(t.step(590, page)).toBe(false)

    // И видимая шапка после программного перехода вниз остаётся видимой
    const s = createTracker()
    walk(s, [0, 90])
    s.hold(2000)
    expect(s.step(2020, page)).toBe(false)
  })

  it('show возвращает шапку (смена ширины на компьютерную)', () => {
    const t = createTracker()
    walk(t, [0, 300, 1500])
    t.show(1500)
    expect(t.hidden).toBe(false)
  })
})
