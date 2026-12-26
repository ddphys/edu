import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scryptAsync = promisify(scrypt)
// OWASP scrypt profile. Allow headroom above the 128 MiB working set.
const profile = Object.freeze({ N: 2 ** 17, r: 8, p: 1, maxmem: 160 * 1024 ** 2 })
const prefix = '$scrypt$v=1$N=' + profile.N + ',r=' + profile.r + ',p=' + profile.p + '$'
const saltBytes = 16
const keyBytes = 32
const dummy = { salt: randomBytes(saltBytes), key: randomBytes(keyBytes) }

export function normalizeLogin(value) {
  if (typeof value !== 'string') return null
  const login = value.trim()
  // Check ASCII before folding. Some non-ASCII letters lowercase to ASCII.
  return /^[A-Za-z0-9._-]{3,48}$/.test(login) ? login.toLowerCase() : null
}

function normalizePassword(value) {
  // Bound work before NFC. Reject lone surrogates instead of replacing them in UTF-8.
  if (typeof value !== 'string' || value.length > 1024 || !value.isWellFormed()) return null
  const normalized = value.normalize('NFC')
  const length = [...normalized].length
  return length >= 15 && length <= 128 ? normalized : null
}

// Enrollment only. Match the entire choice, including simple padding and repeats.
const common = new Set([
  'password', 'passw0rd', 'passwordpassword', 'letmein', 'iloveyou', 'welcome',
  'changeme', 'administrator', 'admin', 'qwerty', 'qwertyuiop', 'qwertyuiopasdfghjkl',
  'abc', 'ddfizz', 'ddphys', 'student', 'teacher', 'correcthorsebatterystaple',
  'thisismypassword', 'thisisapassword', 'mysecretpassword', 'passwordispassword',
  '\u043f\u0430\u0440\u043e\u043b\u044c', '\u0439\u0446\u0443\u043a\u0435\u043d'
])
const sequences = ['0123456789', 'abcdefghijklmnopqrstuvwxyz', 'qwertyuiopasdfghjklzxcvbnm']
const runs = sequences.flatMap(s => [s, [...s].reverse().join('')]).map(s => s.repeat(15))
const repeated = /^(.+)\1+$/su

function predictable(value) {
  const folded = value.normalize('NFKC').toLowerCase()
  if ([...folded.trim()].length < 4 || repeated.test(folded)) return true
  const compact = folded.replace(/[\s\p{P}$+<=>^|~]/gu, '')
  if (!compact) return false
  const base = compact.replace(/^[0-9]+|[0-9]+$/g, '')
  return common.has(base) || repeated.test(compact) || (base.length >= 6 && repeated.test(base)) ||
    (compact.length >= 6 && runs.some(run => run.includes(compact)))
}

export function passwordIssue(value) {
  const normalized = normalizePassword(value)
  if (normalized === null) return 'Введите пароль длиной от 15 до 128 символов.'
  if (predictable(normalized)) return 'Пароль легко угадать. Выберите несколько несвязанных слов.'
  return null
}

// One shared slot per module instance. Transfer it directly to the oldest waiter.
const waiting = []
let busy = false
async function derive(plain, salt) {
  if (busy) {
    if (waiting.length >= 4) {
      throw Object.assign(new Error('Password service busy'), { code: 'ERR_PASSWORD_BUSY' })
    }
    await new Promise(resolve => waiting.push(resolve))
  } else {
    busy = true
  }
  try {
    return await scryptAsync(plain, salt, keyBytes, profile)
  } finally {
    if (waiting.length) waiting.shift()()
    else busy = false
  }
}

export async function hashPassword(plain) {
  const issue = passwordIssue(plain)
  if (issue) throw new RangeError(issue)
  const salt = randomBytes(saltBytes)
  const key = await derive(plain.normalize('NFC'), salt)
  return prefix + salt.toString('hex') + '$' + key.toString('hex')
}

function parse(stored) {
  // Only accept the exact v1 profile. Never use record data as scrypt options.
  if (typeof stored !== 'string' || stored.length !== prefix.length + 2 * (saltBytes + keyBytes) + 1 ||
      !stored.startsWith(prefix)) return null
  const fields = /^([0-9a-f]{32})\$([0-9a-f]{64})$/.exec(stored.slice(prefix.length))
  if (!fields) return null
  return { salt: Buffer.from(fields[1], 'hex'), key: Buffer.from(fields[2], 'hex') }
}

export async function verifyPassword(plain, stored) {
  const normalized = normalizePassword(plain)
  const record = parse(stored)
  const { salt, key } = record ?? dummy
  const actual = await derive(normalized ?? '', salt)
  return timingSafeEqual(actual, key) && record !== null && normalized !== null
}
