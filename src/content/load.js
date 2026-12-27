// Fetch content on page load (see README). Relative URLs work locally and under GitHub Pages
// subpaths.
import { paths } from './format.js'

const BASE = 'content/'
const BUILD = typeof __BUILD_ID__ !== 'undefined' ? __BUILD_ID__ : ''

async function getJson(path) {
  let response
  try {
    response = await fetch(`${BASE}${path}${BUILD ? `?v=${BUILD}` : ''}`)
  } catch {
    throw new Error(`Не удалось загрузить ${path}: нет связи`)
  }
  if (!response.ok) throw new Error(`Не удалось загрузить ${path} (ошибка ${response.status})`)
  return response.json()
}

// Student pages use this source. The editor uses its draft.
export const httpSource = {
  // Load the public site and all courses. List unavailable course IDs in failed while keeping the
  // catalog and other courses accessible.
  async loadPublic() {
    const site = await getJson(paths.site)
    const ids = site.courses ?? []
    const results = await Promise.allSettled(ids.map((id) => getJson(paths.course(id))))
    const courses = results.filter((r) => r.status === 'fulfilled').map((r) => r.value)
    const failed = ids.filter((id, i) => results[i].status === 'rejected')
    return failed.length ? { site, courses, failed } : { site, courses }
  },
  // Only the local grader needs private course data. Remove this request when grading moves to the server.
  loadPrivate: (courseId) => getJson(paths.answers(courseId)),
  imageUrl: (courseId, name) => `${BASE}${paths.image(courseId, name)}`,
}
