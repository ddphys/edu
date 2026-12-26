import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { checkEnv, checkSamples } from './check-config.mjs'

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8')
const env = read('host.env.example')
const unit = read('ddfizz.service')
const proxy = read('Caddyfile.example')

test('samples agree and runtime requires every setting', () => {
  const values = checkSamples(env, unit, proxy)
  assert.deepEqual(checkEnv({ ...values, PATH: '/usr/bin' }), values)
  for (const key of Object.keys(values)) {
    const copy = { ...values }
    delete copy[key]
    assert.throws(() => checkEnv(copy), /missing/)
  }
  for (const version of ['22.0.0', '25.0.0']) assert.throws(() => checkEnv(values, version))
  assert.throws(() => checkEnv({ ...values, DDFIZZ_DEBUG: '1' }))
})

for (const [name, file, before, after] of [
  ['wildcard host', 0, 'HOST=127.0.0.1', 'HOST=0.0.0.0'],
  ['ephemeral port', 0, '3210', '0'],
  ['HTTP origin', 0, 'https:', 'http:'],
  ['origin path', 0, ':8443', ':8443/path'],
  ['proxy wildcard', 0, 'PROXY=127.0.0.1', 'PROXY=*'],
  ['insecure cookie', 0, 'COOKIE=1', 'COOKIE=0'],
  ['automatic setup', 0, 'manual', 'auto'],
  ['temporary DB', 0, '/var/lib/ddfizz', '/tmp'],
  ['web DB', 0, '/var/lib/ddfizz', '/opt/ddfizz/current/lab/web'],
  ['duplicate key', 0, 'NODE_ENV=production', 'NODE_ENV=production\nNODE_ENV=production'],
  ['extra setting', 0, 'NODE_ENV=', 'NODE_OPTIONS=unexpected\nNODE_ENV='],
  ['root user', 1, 'User=ddfizz', 'User=root'],
  ['local launcher', 1, 'hosted.mjs', 'server.mjs'],
  ['world readable state', 1, '0700', '0755'],
  ['proxy wildcard listener', 2, 'bind 127.0.0.1', 'bind ::'],
  ['upstream mismatch', 2, ':3210', ':3211'],
  ['static files', 2, 'reverse_proxy', 'file_server\n    reverse_proxy'],
  ['automatic HTTPS', 2, 'auto_https off', ''],
  ['admin listener', 2, 'admin off', ''],
  ['extra site', 2, 'auto_https off', 'auto_https off\n}\n:80 {']
]) {
  test('refuses ' + name, () => {
    const files = [env, unit, proxy]
    assert.ok(files[file].includes(before))
    files[file] = files[file].replace(before, after)
    assert.throws(() => checkSamples(...files))
  })
}
