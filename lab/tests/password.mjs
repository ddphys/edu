import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHook } from 'node:async_hooks'
import { randomBytes, scrypt } from 'node:crypto'
import { promisify } from 'node:util'
import { normalizeLogin, passwordIssue, hashPassword, verifyPassword } from '../server/password.mjs'

const sample = () => 'g' + randomBytes(16).toString('hex') + 'z'
const recordPattern = /^\$scrypt\$v=1\$N=131072,r=8,p=1\$([a-f0-9]{32})\$([a-f0-9]{64})$/

test('ASCII login normalization, boundary lengths and Unicode aliases', () => {
  assert.equal(normalizeLogin('  A.b-9_C  '), 'a.b-9_c')
  assert.equal(normalizeLogin('A-1'), 'a-1')
  assert.equal(normalizeLogin('Z'.repeat(48)), 'z'.repeat(48))
  for (const bad of [null, undefined, {}, 123, ['xyz'], '', 'ab', 'x'.repeat(49),
    'a b', 'abc/def', 'abc\nxyz', 'abc@', 'ab\u212a', '\u0430bc']) {
    assert.equal(normalizeLogin(bad), null)
  }
})

test('NFC code points, passphrases and whole-password screening', async () => {
  const letters = Array.from({ length: 128 }, (_, i) => String.fromCodePoint(0x1f300 + i))
  for (const n of [14, 15, 128, 129]) {
    const secret = letters.slice(0, n).join('') + (n === 129 ? 'z' : '')
    assert.equal(passwordIssue(secret) === null, n >= 15 && n <= 128)
  }
  assert.equal(passwordIssue('blue marbles roll across snow'), null)
  assert.equal(passwordIssue('31480' + '25197' + '80462'), null)
  assert.equal(passwordIssue('password ' + sample()), null)
  assert.equal(passwordIssue(' ' + sample().slice(0, 13) + ' '), null)
  for (const bad of [null, false, {}, [sample()], '', sample() + '\ud800', ' '.repeat(16),
    ' '.repeat(14) + '1', 'a'.repeat(14) + '1', 'abc'.repeat(5) + '1',
    'x'.repeat(1025), '12'.repeat(12), 'a'.repeat(15), 'Password' + '1234567',
    '0123456789' + '012345', 'qwertyuiop' + 'asdfgh', 'DDfizz-' + '9'.repeat(9)]) {
    assert.match(passwordIssue(bad), /[\u0400-\u04ff]/)
    await assert.rejects(hashPassword(bad), RangeError)
  }
})

test('all 128 code points matter, including the final astral character', async () => {
  const start = sample() + 'b'.repeat(93)
  const record = await hashPassword(start + '\u{1f30f}')
  assert.equal(await verifyPassword(start + '\u{1f30f}', record), true)
  assert.equal(await verifyPassword(start + '\u{1f30e}', record), false)
  assert.equal(await verifyPassword(start + '\u{1f30f}x', record), false)
})

test('fresh salts, independent Node derivation, exact whitespace, case and NFC', async () => {
  const secret = ' A' + sample() + 'e\u0301 '
  const [a, b] = await Promise.all([hashPassword(secret), hashPassword(secret)])
  assert.match(a, recordPattern)
  assert.match(b, recordPattern)
  const [, salt, key] = a.match(recordPattern)
  assert.notEqual(salt, b.match(recordPattern)[1])
  const expected = await promisify(scrypt)(secret.normalize('NFC'), Buffer.from(salt, 'hex'),
    32, { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 ** 2 })
  assert.equal(expected.toString('hex'), key)
  assert.equal(await verifyPassword(secret, a), true)
  assert.equal(await verifyPassword(secret.normalize('NFC'), b), true)
  for (const wrong of [secret.trim(), secret.toLowerCase(), secret + 'x', null, '\udfff' + secret]) {
    assert.equal(await verifyPassword(wrong, a), false)
  }
})

// Count native submissions on Node 24 without relying on elapsed time or logging inputs.
async function observeWork(run) {
  let count = 0
  const hook = createHook({ init(id, type) { if (type === 'SCRYPTREQUEST') count++ } })
  hook.enable()
  try { await run(() => count) } finally { hook.disable() }
  return count
}

test('missing, corrupt and unsupported records each use one KDF and fail closed', async () => {
  const secret = sample()
  const stored = await hashPassword(secret)
  const invalid = [
    null, undefined, {}, '', 'x'.repeat(10000), stored + '\n', stored.slice(0, -1),
    stored.replace('v=1', 'v=2'), stored.replace('131072', '262144'),
    stored.replace('r=8', 'r=1'), stored.replace('p=1', 'p=9'),
    stored.replace(/\$[a-f0-9]{32}\$/, '$' + 'z'.repeat(32) + '$'),
    stored.slice(0, -1) + '!', stored.slice(0, -1) + (stored.endsWith('0') ? '1' : '0')
  ]
  for (const value of invalid) {
    const count = await observeWork(async () => {
      assert.equal(await verifyPassword(secret, value), false)
    })
    assert.equal(count, 1)
  }
})

test('hash, verify and dummy work share one slot and four waiting places, then recover', async () => {
  const secret = sample()
  const record = await hashPassword(secret)
  const count = await observeWork(async submissions => {
    const jobs = [verifyPassword(secret, null), hashPassword(secret), verifyPassword(secret, record),
      verifyPassword(null, null), verifyPassword(secret, '')]
    const results = Promise.all(jobs)
    assert.equal(submissions(), 1)
    await assert.rejects(verifyPassword(secret, record), { code: 'ERR_PASSWORD_BUSY' })
    await assert.rejects(hashPassword(secret), { code: 'ERR_PASSWORD_BUSY' })
    const [missing, encoded, valid, malformed, empty] = await results
    assert.match(encoded, recordPattern)
    assert.deepEqual([missing, valid, malformed, empty], [false, true, false, false])
  })
  assert.equal(count, 5)
  assert.equal(await verifyPassword(secret, record), true)
})
