import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeLogin, validLength } from '../web/access.mjs'

test('trim and fold only permitted ASCII login characters', () => {
  assert.equal(normalizeLogin('  A_b-1.X  '), 'a_b-1.x')
  assert.equal(normalizeLogin('a01'), 'a01')
  assert.equal(normalizeLogin('A'.repeat(48)), 'a'.repeat(48))
  for (const bad of ['', '  ', 'aa', 'a'.repeat(49), 'a b', 'a/b', 'a@b', 'a\nb', 'abK', 'ab\u0430']) {
    assert.equal(normalizeLogin(bad), null)
  }
})

test('15 to 128 code points inclusive, without trimming or folding', () => {
  for (const character of ['a', '🧲']) {
    for (const length of [0, 1, 14, 15, 16, 127, 128, 129, 4096]) {
      assert.equal(validLength(character.repeat(length)), length >= 15 && length <= 128)
    }
  }
  assert.ok(validLength(' ' + 'a'.repeat(13) + ' '))
  assert.equal(validLength('e\u0301'.repeat(7) + 'x'), false)
  assert.equal(validLength('e\u0301'.repeat(128)), true)
  assert.equal(validLength('x'.repeat(15) + '\ud800'), false)
})
