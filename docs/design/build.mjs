// npm install && npm run build -> dist/variants/*.html (each file works on its own)
import { mkdirSync, writeFileSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { page } from './lib.mjs'

const here = dirname(fileURLToPath(import.meta.url))
export const VARIANTS = ['a-today', 'b-lab', 'c-longread', 'd-map', 'e-poster', 'f-bench']
const out = join(here, 'dist/variants')
mkdirSync(out, { recursive: true })
for (const id of VARIANTS) {
  const v = (await import(`./variants/${id}.mjs`)).default
  const file = join(out, `${id}.html`)
  writeFileSync(file, page({ title: `${v.name} · макет ddphys`, fonts: v.fonts, css: v.css, body: v.body, script: v.script }))
  console.log(id, Math.round(statSync(file).size / 1024), 'KiB')
}
