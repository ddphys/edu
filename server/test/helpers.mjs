// A throwaway database and a running server for checks.
// Needs PostgreSQL and a user allowed to create databases:
//   TEST_DATABASE_URL=postgres://edu:edu@127.0.0.1:5432/edu (the default)
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import pg from 'pg'
import { buildApp } from '../src/app.js'
import { readConfig, ROOT } from '../src/config.js'
import { importContent } from '../src/content.js'
import { createDb, migrate } from '../src/db.js'

let portOffset = 0
const ADMIN_URL = process.env.TEST_DATABASE_URL || 'postgres://edu:edu@127.0.0.1:5432/edu'

export function requireLocalTestDatabase() {
  const url = new URL(ADMIN_URL)
  if (!['postgres:', 'postgresql:'].includes(url.protocol) ||
      !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) || url.search || url.hash) {
    throw new Error('Use local PostgreSQL without connection overrides')
  }
}

async function admin(sql) {
  const client = new pg.Client({ connectionString: ADMIN_URL })
  await client.connect()
  try {
    await client.query(sql)
  } finally {
    await client.end()
  }
}

export function fixturePort() {
  const base = Number(process.env.TEST_HTTP_BASE || 0)
  if (process.env.TEST_HTTP_BASE && (!Number.isInteger(base) || base < 1024 || base > 64000)) {
    throw new Error('Invalid TEST_HTTP_BASE')
  }
  return base ? base + portOffset++ : 0
}

export async function startServer({ env = {}, distDir } = {}) {
  const port = fixturePort()
  const name = `edu_check_${process.pid}_${Math.random().toString(36).slice(2, 8)}`
  await admin(`CREATE DATABASE ${name}`)
  const url = new URL(ADMIN_URL)
  url.pathname = `/${name}`

  // Without a built site: a folder that imitates it, answer keys included
  let tmp = null
  if (!distDir) {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'edu-dist-'))
    fs.writeFileSync(path.join(tmp, 'index.html'), '<!doctype html><title>edu</title>')
    fs.mkdirSync(path.join(tmp, 'assets'))
    fs.writeFileSync(path.join(tmp, 'assets/app.js'), 'export {}')
    fs.cpSync(path.join(ROOT, 'public/content'), path.join(tmp, 'content'), { recursive: true })
  }
  const config = readConfig({ DATABASE_URL: url.href, DIST_DIR: distDir ?? tmp, ...env })

  const server = { config, url: url.href }
  if (port) server.port = port
  server.start = async () => {
    server.pool = createDb(config.databaseUrl)
    await migrate(server.pool, () => {})
    await importContent(server.pool, config.contentDir)
    server.app = await buildApp({ pool: server.pool, config })
    await server.app.listen({ host: '127.0.0.1', port: server.port ?? 0 })
    server.port = server.app.server.address().port
    server.base = `http://127.0.0.1:${server.port}/`
  }
  server.stop = async () => {
    server.app.server.closeAllConnections()
    await server.app.close()
    await server.pool.end()
  }
  server.destroy = async () => {
    await server.stop()
    // The pool is drained. Avoid signalling other roles during connection teardown.
    await admin(`DROP DATABASE ${name}`)
    if (tmp) fs.rmSync(tmp, { recursive: true, force: true })
  }
  await server.start()
  return server
}

// A browser-like client: keeps the session cookie and sends the site's header
export function client(server) {
  let cookie = ''
  const fetcher = async (input, init = {}) => {
    const response = await fetch(new URL(input, server.base), { ...init, headers: { ...init.headers, ...(cookie ? { cookie } : {}) } })
    const set = response.headers.getSetCookie().find((c) => c.startsWith('edu_sid='))
    if (set) cookie = set.split(';')[0] === 'edu_sid=' ? '' : set.split(';')[0]
    return response
  }
  const call = async (method, url, body) => {
    const response = await fetcher(url, {
      method,
      headers: { 'x-edu': '1', ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const type = response.headers.get('content-type') ?? ''
    return { status: response.status, body: type.includes('json') ? await response.json() : await response.text(), headers: response.headers }
  }
  return { fetch: fetcher, get: (u) => call('GET', u), post: (u, b) => call('POST', u, b ?? {}), put: (u, b) => call('PUT', u, b), delete: (u) => call('DELETE', u) }
}
