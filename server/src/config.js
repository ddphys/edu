// Every setting comes from the environment (see server/.env.example).
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

export function readConfig(env = process.env) {
  return {
    databaseUrl: env.DATABASE_URL || 'postgres://edu:edu@127.0.0.1:5432/edu',
    host: env.HOST || '127.0.0.1',
    port: Number(env.PORT || 3000),
    // Built site: VITE_BACKEND=server npm run build
    distDir: path.resolve(ROOT, env.DIST_DIR || 'dist'),
    // Courses to import. May point to a private folder outside the public repository.
    contentDir: path.resolve(ROOT, env.CONTENT_DIR || 'public/content'),
    importOnStart: env.IMPORT_ON_START !== 'false',
    // true: a visitor solves without an account, progress is kept for the cookie.
    // false: answering requires an account (invite link).
    guests: env.GUESTS !== 'false',
    // Proxies whose X-Forwarded-* headers are believed. Never "all".
    trustProxy: env.TRUST_PROXY || 'loopback,uniquelocal',
    sessionDays: Number(env.SESSION_DAYS || 180),
  }
}
