// Passwords, sessions, rate limits.
import crypto from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(crypto.scrypt)
// One of the OWASP-recommended scrypt settings; uses 32 MB per check
const COST = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }

export const COOKIE = 'edu_sid'
export const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex')
export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url')

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16)
  const key = await scrypt(password, salt, 64, COST)
  return ['scrypt', COST.N, COST.r, COST.p, salt.toString('base64'), key.toString('base64')].join('$')
}

export async function verifyPassword(password, stored) {
  const [kind, N, r, p, salt, hash] = String(stored).split('$')
  if (kind !== 'scrypt' || !hash) return false
  const expected = Buffer.from(hash, 'base64')
  const key = await scrypt(password, Buffer.from(salt, 'base64'), expected.length, { N: +N, r: +r, p: +p, maxmem: COST.maxmem })
  return crypto.timingSafeEqual(key, expected)
}

export async function createSession(db, reply, req, userId, days) {
  const token = randomToken()
  const expires = new Date(Date.now() + days * 864e5)
  await db.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [sha256(token), userId, expires])
  reply.setCookie(COOKIE, token, { path: '/', httpOnly: true, sameSite: 'lax', secure: req.protocol === 'https', expires })
}

export const isStaff = (user) => user?.role === 'teacher' || user?.role === 'admin'

// No more than `limit` hits per key within the window. Kept in memory: one server process.
export function rateLimit(limit, windowMs) {
  const hits = new Map()
  return (key) => {
    const now = Date.now()
    if (hits.size > 10000) for (const [k, list] of hits) if (now - list.at(-1) > windowMs) hits.delete(k)
    const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs)
    list.push(now)
    hits.set(key, list)
    return list.length <= limit
  }
}
