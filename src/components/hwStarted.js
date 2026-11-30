// «Ученик уже нажимал „Приступить к ДЗ“ в этом уроке» — отметка в localStorage по ключу курс+урок.
// Хранилище может быть недоступно (частный режим, запрет в настройках): тогда отметки просто нет,
// и ДЗ считается начатым, только когда у задач появились ответы.
const PREFIX = 'edu-hw-started:'

const keyOf = (courseId, lessonId) => `${PREFIX}${courseId}/${lessonId}`

function storage() {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

export function wasStarted(courseId, lessonId) {
  try {
    return storage()?.getItem(keyOf(courseId, lessonId)) === '1'
  } catch {
    return false
  }
}

export function markStarted(courseId, lessonId) {
  try {
    storage()?.setItem(keyOf(courseId, lessonId), '1')
  } catch {
    /* без хранилища — просто не запоминаем */
  }
}

// Сброс прогресса по курсу: все уроки курса снова «не начаты»
export function forgetStarted(courseId) {
  try {
    const s = storage()
    if (!s) return
    const prefix = `${PREFIX}${courseId}/`
    const keys = []
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i)
      if (k?.startsWith(prefix)) keys.push(k)
    }
    for (const k of keys) s.removeItem(k)
  } catch {
    /* ничего страшного */
  }
}
