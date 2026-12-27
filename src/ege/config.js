// Physics EGE grading settings follow FIPI’s 2026 guidance.
// Update the conversion scale and threshold here when they change. Scoring logic only reads them.

export const EGE = {
  year: 2026,
  // Maximum points for tasks 1..26 total 45.
  maxes: [1, 1, 1, 1, 2, 2, 1, 1, 2, 2, 1, 1, 1, 2, 2, 1, 2, 2, 1, 1, 3, 2, 2, 3, 3, 4],
  // Part 1 covers tasks 1..part1. Part 2 covers the rest.
  part1: 20,
  // Index the scaled score table by raw score from 0 to 45.
  scale: [0, 5, 9, 14, 18, 23, 27, 32, 36, 39, 41, 43, 44, 46, 48, 49, 51, 53, 54, 56, 58, 59, 61, 62, 64, 65, 67, 68, 70, 71, 73, 74, 76, 77, 79, 80, 82, 84, 86, 88, 90, 92, 94, 96, 98, 100],
  // Minimum scaled score
  minTest: 36,
  // Default student target and allowed range
  defaultGoal: 80,
  // The teacher approved the topics and colors. Do not change them.
  // light and dark set the topic stripe color for each theme. card sets its color in the result image.
  topics: [
    { id: 'mech', name: 'Механика', short: 'Механика', tasks: [1, 2, 3, 4, 5, 6, 22, 26], light: '#3B82F6', dark: '#6EA8FF' },
    { id: 'mol', name: 'МКТ и термодинамика', short: 'МКТ и термодинамика', tasks: [7, 8, 9, 10, 23, 24], light: '#2FAE62', dark: '#5FD08A' },
    { id: 'el', name: 'Электродинамика', short: 'Электродинамика', tasks: [11, 12, 13, 14, 15, 21, 25], light: '#EAB308', dark: '#F2C94C' },
    { id: 'q', name: 'Квантовая физика', short: 'Квантовая', tasks: [16, 17], light: '#E5483B', dark: '#F27B72' },
    { id: 'meth', name: 'Методы познания', short: 'Методы', tasks: [19, 20], light: '#A3A9B5', dark: '#9AA3B2' },
    { id: 'mix', name: 'Сквозное (18)', short: 'Сквозное', tasks: [18], light: '#16181D', dark: '#ECEEF2' },
  ],
  // Tooltips for task numbers
  notes: {
    13: 'Электродинамика: колебания и оптика',
    18: 'Сквозное: по всем разделам',
    21: 'Качественная задача: электродинамика',
    22: 'Расчётная задача по механике',
    23: 'МКТ и термодинамика, расчётная задача',
    24: 'МКТ и термодинамика, высокий уровень',
    25: 'Геометрическая оптика',
    26: 'Механика с обоснованием',
  },
}
