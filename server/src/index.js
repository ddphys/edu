import fs from 'node:fs'
import path from 'node:path'
import { buildApp, cleanup } from './app.js'
import { readConfig } from './config.js'
import { importAtStart } from './content.js'
import { createDb, migrate } from './db.js'

const config = readConfig()
const pool = createDb(config.databaseUrl)

await migrate(pool)
if (config.importOnStart) await importAtStart(pool, config.contentDir)
if (!fs.existsSync(path.join(config.distDir, 'index.html')))
  console.warn(`No built site in ${config.distDir}. Run: VITE_BACKEND=server npm run build`)

const app = await buildApp({ pool, config, logger: { level: 'warn' } })
await cleanup(pool)
const timer = setInterval(() => cleanup(pool).catch((e) => console.error(e.message)), 6 * 60 * 60e3)
await app.listen({ host: config.host, port: config.port })
console.log(`edu server: http://${config.host}:${config.port}/  (guests ${config.guests ? 'on' : 'off'})`)

for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, async () => {
    clearInterval(timer)
    await app.close()
    await pool.end()
    process.exit(0)
  })
