// Shared test fixtures
import { DEFAULT_XP_RULES } from '../src/lib.js'
import { splitCourse } from '../src/content/format.js'

// One course with a single answer, a grouped two-field problem and a video question.
export function sampleCourse(overrides = {}) {
  return {
    id: 'demo',
    title: 'Course',
    teacher: { name: 'Teacher' },
    ...structuredClone(DEFAULT_XP_RULES),
    lessons: [
      {
        id: 'l1',
        title: 'First lesson',
        videoUrl: 'https://youtu.be/dQw4w9WgXcQ',
        quiz: [{ time: 10, question: 'Question?', options: ['A', 'B', 'C'], correct: 1, explain: 'Because B is correct' }],
        tasks: [
          {
            id: 't1',
            type: 'number',
            level: 3,
            title: 'One number',
            text: 'Find $x$',
            answer: 8,
            hints: ['First hint', 'Second hint'],
            solution: 'Solution $x = 8$',
          },
          {
            title: 'Group',
            tasks: [
              {
                id: 't2',
                type: 'number',
                level: 2,
                title: 'Two fields',
                text: 'Find the time and range',
                parts: [
                  { label: 'Time, s', answer: 2 },
                  { label: 'Range, m', answer: 34.6, tolerance: 0.1 },
                ],
              },
            ],
          },
        ],
      },
    ],
    ...overrides,
  }
}

export const sampleContent = (courseOverrides) => ({
  site: { title: 'Site', legacyCourse: 'demo' },
  courses: [sampleCourse(courseOverrides)],
})

// Serve full content through the local API as in the editor preview.
export function sourceOf(content) {
  const parts = Object.fromEntries(content.courses.map((c) => [c.id, splitCourse(c)]))
  return {
    loadPublic: async () => ({
      site: { ...content.site, courses: content.courses.map((c) => c.id) },
      courses: content.courses.map((c) => parts[c.id].course),
    }),
    loadPrivate: async (id) => parts[id].answers,
    imageUrl: (id, name) => `content/courses/${id}/images/${name}`,
  }
}
