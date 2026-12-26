#!/usr/bin/env node
import assert from 'node:assert/strict'
import { accessSync, constants, lstatSync, readFileSync, realpathSync } from 'node:fs'
import { dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DatabaseSync } from 'node:sqlite'

const expected = {
  NODE_ENV: 'production',
  DDFIZZ_HOST: '127.0.0.1',
  DDFIZZ_PORT: '3210',
  DDFIZZ_DB: '/var/lib/ddfizz/pilot.sqlite',
  DDFIZZ_ORIGIN: 'https://pilot.invalid:8443',
  DDFIZZ_PROXY: '127.0.0.1',
  DDFIZZ_SECURE_COOKIE: '1',
  DDFIZZ_LAUNCH: 'manual'
}

function requireSetting(ok, reason) {
  if (!ok) throw new Error(reason)
}

export function checkEnv(env, version = process.versions.node) {
  requireSetting(version.split('.')[0] === '24', 'Node 24 required')
  for (const [key, value] of Object.entries(expected)) {
    requireSetting(env[key] === value, 'Invalid or missing ' + key)
  }
  for (const key of Object.keys(env)) {
    requireSetting(!key.startsWith('DDFIZZ_') || Object.hasOwn(expected, key), 'Unknown DDFIZZ setting')
  }
  return { ...expected }
}

function lines(text) {
  return text.replaceAll('\r\n', '\n').split('\n').filter(line => line && !line.startsWith('#'))
}

// Intentionally narrow grammar. This checks drift in the samples only.
export function checkSamples(envText, unitText, caddyText) {
  const values = Object.create(null)
  for (const line of lines(envText)) {
    const pair = /^([A-Z_]+)=(.+)$/.exec(line)
    requireSetting(pair && Object.hasOwn(expected, pair[1]) && !Object.hasOwn(values, pair[1]),
      'Invalid, unknown or duplicate setting')
    values[pair[1]] = pair[2]
  }
  const env = checkEnv(values)
  const unit = [
    '[Unit]', 'Description=DDFizz isolated rehearsal', 'StartLimitIntervalSec=60', 'StartLimitBurst=3',
    '[Service]', 'Type=exec', 'User=ddfizz', 'Group=ddfizz', 'WorkingDirectory=/opt/ddfizz/current',
    'EnvironmentFile=/etc/ddfizz/host.env', 'StateDirectory=ddfizz', 'StateDirectoryMode=0700', 'UMask=0077',
    'ExecStartPre=/usr/bin/node /opt/ddfizz/current/lab/ops/hosting/check-config.mjs --service',
    'ExecStart=/usr/bin/node /opt/ddfizz/current/lab/hosted.mjs',
    'Restart=on-failure', 'RestartSec=5s', 'TimeoutStopSec=30s', 'NoNewPrivileges=yes',
    'ProtectSystem=strict', 'ProtectHome=yes', 'PrivateTmp=yes', 'LimitCORE=0'
  ]
  const proxy = [
    '{', 'admin off', 'auto_https off', '}', env.DDFIZZ_ORIGIN + ' {', 'bind ' + env.DDFIZZ_PROXY,
    'tls /etc/caddy/fixtures/pilot.crt /etc/caddy/fixtures/pilot.key',
    'reverse_proxy ' + env.DDFIZZ_HOST + ':' + env.DDFIZZ_PORT + ' {',
    'header_up -Forwarded', '}', '}'
  ]
  requireSetting(JSON.stringify(lines(unitText)) === JSON.stringify(unit), 'Unit drift')
  requireSetting(JSON.stringify(lines(caddyText).map(line => line.trim())) === JSON.stringify(proxy), 'Proxy drift')
  return env
}

export function checkService(env) {
  const { DDFIZZ_DB: path } = checkEnv(env)
  requireSetting(process.platform === 'linux' && process.getuid() !== 0, 'Non-root Linux service required')
  // Refuse a missing volume/file before openStore can seed a fresh database.
  for (const name of [dirname(path), path]) {
    const stat = lstatSync(name)
    requireSetting(realpathSync(name) === name && stat.uid === process.getuid() && !(stat.mode & 0o077),
      'Unsafe owner, mode or path')
    requireSetting(name === path ? stat.isFile() && stat.nlink === 1 : stat.isDirectory(), 'Unexpected file type')
    accessSync(name, constants.R_OK | constants.W_OK | (name === path ? 0 : constants.X_OK))
  }
  const db = new DatabaseSync(path, { readOnly: true })
  try { checkSetup(db) } finally { db.close() }
}

export function checkSetup(db) {
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 2)
  requireSetting(db.prepare("SELECT 1 FROM users u JOIN credentials c ON u.id=c.user_id WHERE u.id=1 AND u.role='teacher' AND length(c.secret)>0").get(),
    'Teacher setup required')
}

// A release symlink such as /opt/ddfizz/current must never bypass ExecStartPre.
if (import.meta.main ?? (process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url)) {
  try {
    const args = process.argv.slice(2)
    if (!args.length) {
      const read = name => readFileSync(new URL(name, import.meta.url), 'utf8')
      checkSamples(read('host.env.example'), read('ddfizz.service'), read('Caddyfile.example'))
      console.log('PASS offline sample contract only. Exposure blocked.')
    } else if (args.length === 1 && args[0] === '--service') {
      checkService(process.env)
    } else throw new Error()
  } catch {
    console.error('STOP configuration rejected. Check Node 24, pinned settings and private service state.')
    process.exitCode = 1
  }
}
