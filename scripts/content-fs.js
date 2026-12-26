// Read and validate public/content on disk.
// Used by Vite, tests and npm run check.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { HEAVY_IMAGE_BYTES, filesToContent, paths } from '../src/content/format.js'
import { errorsOnly, formatIssues, validateContent, warningsOnly } from '../src/content/validate.js'
import { courseTasks } from '../src/lib.js'

export const CONTENT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/content')

// Return { content, issues } for the directory.
// Include file errors such as invalid JSON and missing images
// alongside shared validation results.
export function checkContentDir(dir = CONTENT_DIR) {
  const issues = []
  const fileIssue = (level, file, message) => issues.push({ level, path: '', where: `File ${file}`, message })
  const raw = {}

  const read = (rel) => {
    if (rel in raw) return raw[rel]
    const file = path.join(dir, rel)
    if (!fs.existsSync(file)) return (raw[rel] = undefined)
    try {
      return (raw[rel] = JSON.parse(fs.readFileSync(file, 'utf8')))
    } catch (e) {
      fileIssue('error', rel, `cannot read JSON — ${e.message}`)
      return (raw[rel] = undefined)
    }
  }

  let content
  try {
    content = filesToContent(read)
  } catch (e) {
    fileIssue('error', paths.site, e.message)
    return { content: null, issues }
  }
  if (issues.length) return { content, issues }

  for (const course of content.courses) {
    const pub = read(paths.course(course.id))
    const priv = read(paths.answers(course.id))
    if (pub.id !== course.id || !fs.existsSync(path.join(dir, paths.course(course.id))))
      fileIssue('error', paths.course(course.id), `course ID “${pub.id}” does not match the folder name`)
    if (!priv) fileIssue('error', paths.answers(course.id), 'answers file missing')

    // Both parts must describe the same problems.
    const ids = new Set(courseTasks(course).map((t) => t.id))
    for (const id of Object.keys(priv?.tasks ?? {}))
      if (!ids.has(id)) fileIssue('warn', paths.answers(course.id), `answer refers to unknown problem “${id}”`)
    for (const t of courseTasks(pub))
      if ((t.hintCount ?? 0) !== (priv?.tasks?.[t.id]?.hints?.length ?? 0))
        fileIssue('error', paths.course(course.id), `problem “${t.id}” hint count is ${t.hintCount ?? 0} in course.json and ${priv?.tasks?.[t.id]?.hints?.length ?? 0} in answers.json`)
    for (const lesson of pub.lessons ?? [])
      if ((lesson.quiz?.length ?? 0) !== (priv?.quiz?.[lesson.id]?.length ?? 0))
        fileIssue('error', paths.answers(course.id), `lesson “${lesson.id}” has ${lesson.quiz?.length ?? 0} video questions and ${priv?.quiz?.[lesson.id]?.length ?? 0} answers`)

    // Check listed images against the directory.
    const imagesDir = path.join(dir, paths.images(course.id))
    const onDisk = fs.existsSync(imagesDir) ? fs.readdirSync(imagesDir) : []
    for (const name of Object.keys(course.images ?? {})) {
      const rel = paths.image(course.id, name)
      if (!onDisk.includes(name)) fileIssue('error', rel, 'listed image file missing')
      else if (fs.statSync(path.join(imagesDir, name)).size > HEAVY_IMAGE_BYTES)
        fileIssue('warn', rel, `large image (${Math.round(fs.statSync(path.join(imagesDir, name)).size / 1024)} KB) — compress it in the editor`)
    }
    for (const name of onDisk)
      if (!course.images?.[name]) fileIssue('warn', paths.image(course.id, name), 'image file exists but the course does not list it')
  }

  issues.push(...validateContent(content))
  return { content, issues }
}

// Log warnings and report all errors before stopping the build.
export function assertContentOk(dir = CONTENT_DIR, log = console.warn) {
  const { issues } = checkContentDir(dir)
  const errors = errorsOnly(issues)
  const warnings = warningsOnly(issues)
  if (warnings.length) log(`\nContent warnings (${warnings.length})\n${formatIssues(warnings)}\n`)
  if (errors.length)
    throw new Error(
      `Errors in public/content (${errors.length}) — build stopped:\n${formatIssues(errors)}\n\n` +
        'Fix the errors in the course editor (#/admin) and export the archive again.',
    )
  return { warnings }
}

// CLI entry point for npm run check.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    assertContentOk(CONTENT_DIR, console.log)
    console.log('Content checks passed.')
  } catch (e) {
    console.error(e.message)
    process.exit(1)
  }
}
