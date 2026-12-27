// The built site and the courses. One rule matters here: answer keys are never sent to students,
// although the build folder contains them (content/courses/*/answers.json).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ID_PATTERN } from '../../src/content/validate.js'
import { IMAGE_NAME } from '../../src/content/text.js'
import { isStaff } from './auth.js'
import { fail } from './http.js'

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.ttf': 'font/ttf', '.pdf': 'application/pdf', '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
}

const file = (name) => fs.promises.stat(name).then((s) => (s.isFile() ? s : null), () => null)

export default async function staticRoutes(app) {
  const { config, content } = app
  const dist = path.resolve(config.distDir)

  async function send(req, reply, name, cache = 'no-cache') {
    const stat = await file(name)
    if (!stat) fail(404, 'Не найдено')
    const etag = `"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`
    reply.header('etag', etag).header('cache-control', cache)
    if (req.headers['if-none-match'] === etag) return reply.code(304).send()
    reply.header('content-type', TYPES[path.extname(name).toLowerCase()] ?? 'application/octet-stream').header('content-length', stat.size)
    return reply.send(fs.createReadStream(name))
  }

  const course = async (id) => (ID_PATTERN.test(id) ? await content.course(id) : null) ?? fail(404, 'Не найдено')

  app.get('/content/site.json', async () => (await content.site()) ?? fail(404, 'Курсы ещё не загружены'))
  app.get('/content/courses/:id/course.json', async (req) => (await course(req.params.id)).pub)
  // The course editor needs the keys; nobody else gets them
  app.get('/content/courses/:id/answers.json', async (req, reply) => {
    if (!isStaff(req.user)) fail(403, 'Только для преподавателя')
    reply.header('cache-control', 'private, no-store')
    return (await course(req.params.id)).priv
  })
  app.get('/content/courses/:id/images/:name', async (req, reply) => {
    const { id, name } = req.params
    if (!ID_PATTERN.test(id) || !IMAGE_NAME.test(name)) fail(404, 'Не найдено')
    // A script inside an SVG must not run when the file is opened directly
    reply.header('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox")
    return send(req, reply, path.join(config.contentDir, 'courses', id, 'images', name), 'public, max-age=3600')
  })

  app.get('/account', async (req, reply) => send(req, reply, fileURLToPath(new URL('./pages/account.html', import.meta.url))))

  app.get('/*', async (req, reply) => {
    let name = req.params['*']
    if (name === '' || name.endsWith('/')) name += 'index.html'
    const full = path.resolve(dist, `./${name}`)
    const inside = path.relative(dist, full)
    // Outside the build folder, hidden files, or anything under content/: not from disk
    if (inside.startsWith('..') || path.isAbsolute(inside) || name.includes('\0')) fail(404, 'Не найдено')
    const parts = inside.split(path.sep)
    if (parts[0].toLowerCase() === 'content' || parts.some((p) => p.startsWith('.'))) fail(404, 'Не найдено')
    return send(req, reply, full, parts[0] === 'assets' ? 'public, max-age=31536000, immutable' : 'no-cache')
  })
}
