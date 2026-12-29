'use strict'
// Run with a trusted Node outside the kit. Static checks only, on a quiescent local copy.
// node windows/check-kit.cjs KIT [--source MODULES_DIR]
const fs = require('node:fs')
const path = require('node:path')

const course = 'index.html', home = 'modules/index.html', guide = 'modules/guide.html'
const copies = new Map([
  [course, '../index.html'], [home, 'index.html'], [guide, 'guide.html'], ['store.cjs', 'windows/store.cjs']
])
const navigation = new Map([[course, [home]], [home, [course, guide]], [guide, [home]]])
const errors = new Set()

// Never log input paths, file contents, exception messages, IDs or archive names.
function check(label, fn) {
  try { return fn() } catch (err) {
    errors.add(label + (err.code === 'ENOENT' ? ':missing' : ':unsafe-or-invalid'))
  }
}

function inspect(file, directory = false) {
  const stat = fs.lstatSync(file)
  if (stat.isSymbolicLink() || !(directory ? stat.isDirectory() :
    stat.isFile() && stat.nlink === 1 && stat.size > 0)) throw Error()
  const real = fs.realpathSync.native(file)
  if (process.platform === 'win32' ? real.toLowerCase() !== file.toLowerCase() : real !== file) throw Error()
  return stat.size
}

function localDirectory(input) {
  const dir = path.resolve(input)
  const root = path.parse(dir).root
  if (process.platform === 'win32' && (!/^[a-z]:\\$/i.test(root) || dir.slice(3).includes(':'))) throw Error()
  let part = root
  for (const name of dir.slice(root.length).split(path.sep).filter(Boolean)) {
    part = path.join(part, name)
    inspect(part, true)
  }
  return dir
}

function read(file, limit = 16 * 1024 * 1024) {
  if (inspect(file) > limit) throw Error()
  return fs.readFileSync(file)
}

// install.ps1 ships three self-contained pages. Resolve only within this fixed set,
// never request a URL or use a value extracted from markup as a filesystem path.
function checkPage(page, html) {
  const needed = new Set(navigation.get(page))
  const markup = html.replace(/<!--[\s\S]*?-->/g, '')
  // The course builds its navigation from an inline script template.
  if (page === course && /<a\b[^>]*?\shref\s*=\s*["'](?:\.\/)?modules\/index\.html(?:[?#][^"']*)?["']/i.test(markup))
    needed.delete(home)
  const body = markup.replace(/(<script\b[^>]*>)[\s\S]*?<\/script\s*>/gi, '$1')
  if (/<base\b/i.test(body)) errors.add(page + ':base')
  function reference(raw, anchor) {
    const ref = raw.trim()
    if (/^#/.test(ref) || (!anchor && /^data:/i.test(ref))) return
    const name = ref.split(/[?#]/, 1)[0]
    const target = path.posix.join(path.posix.dirname(page), name)
    if (!anchor || !/^(?:\.\.?\/)*(?:modules\/)?(?:index|guide)\.html$/.test(name) ||
        !navigation.has(target)) errors.add(page + ':broken-reference')
    else needed.delete(target)
  }
  for (const [tag, type] of body.matchAll(/<([a-z][\w:-]*)\b[^>]*>/gi)) {
    for (const [, attr, a, b, c] of tag.matchAll(/\s(href|src|poster|srcset)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi))
      reference(a ?? b ?? c, /^a$/i.test(type) && /^href$/i.test(attr))
  }
  for (const [, url, imported] of body.matchAll(/\burl\(\s*["']?([^"')]+)|@import\s+["']([^"']+)/gi))
    reference(url ?? imported, false)
  for (const target of needed) errors.add(page + ':missing-link:' + target)
}

function checkArchives(dir) {
  inspect(dir, true)
  const names = fs.readdirSync(dir)
  for (const name of names) {
    if (!/^modules-\d{13}-[a-f0-9]{24}\.ddm$/.test(name)) throw Error()
    const size = inspect(path.join(dir, name))
    if (size <= 36 || size > 121000000) throw Error()
  }
  return names.length
}

function verify(kit, source) {
  const root = check('kit', () => localDirectory(kit))
  const src = source && check('source', () => localDirectory(source))
  if (!root) return
  const file = name => path.join(root, name)
  const modules = check('modules', () => localDirectory(file('modules')))
  for (const [name, original] of copies) {
    if (!modules && name.startsWith('modules/')) continue
    const bytes = check(name, () => read(file(name)))
    if (!bytes) continue
    if (navigation.has(name)) check(name, () => checkPage(name, bytes.toString('utf8')))
    if (src) check('source/' + name, () => {
      const sourceFile = path.resolve(src, original)
      inspect(path.dirname(sourceFile), true)
      if (!bytes.equals(read(sourceFile))) errors.add(name + ':different')
    })
  }
  for (const name of ['node.exe', 'Восстановить модули.cmd','Проверить модули.cmd']) check(name, () => inspect(file(name)))
  check('recovery.key', () => {
    if (inspect(file('recovery.key')) !== 32) throw Error()
  })
  check('manifest.json', () => {
    const meta = JSON.parse(read(file('manifest.json'), 1024))
    if (meta.version !== 1 || typeof meta.id !== 'string' || typeof meta.channel !== 'string' ||
      !/^[a-f0-9]{64}$/.test(meta.id) ||
      !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(meta.channel)) throw Error()
  })
  return check('archives', () => checkArchives(file('archives')))
}

const args = process.argv.slice(2)
if (!args[0] || args[0].startsWith('--') ||
    !(args.length === 1 || (args.length === 3 && args[1] === '--source' && args[2]))) {
  console.error('Usage: node windows/check-kit.cjs KIT [--source MODULES_DIR]')
  process.exitCode = 2
} else {
  const archives = verify(args[0], args[2])
  const status = errors.size ? 'failed' : archives ? 'ok' : 'waiting'
  console.log(JSON.stringify({ status, staticOnly: true, archives, compareSource: !!args[2], errors: [...errors] }))
  if (errors.size) process.exitCode = 1
}
