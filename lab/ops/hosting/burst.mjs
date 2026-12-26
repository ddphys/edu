import assert from 'node:assert/strict'
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { isMainThread, parentPort, workerData, Worker } from 'node:worker_threads'
import { openStore } from '../../server/store.mjs'

// Same fictional class and mix of seed tasks in each trial. No database argument.
const classSize = 24
const answers = [['2'], [2], ['25,2', '420'], [0, 2], ['2.5']]

function prepare(path) {
  const store = openStore(path)
  try {
    const teacher = store.enter(store.start().code)
    const create = (route, body) => store.handle(teacher, 'POST', route, { _viewer: 1, ...body })
    const students = Array.from({ length: classSize }, (_, i) => {
      const { id } = create('/student', { name: 'Synthetic ' + i })
      const ticket = create('/invite', { studentId: id }).url.split('#login=')[1]
      return { id, session: store.enter(ticket) }
    })
    return answers.flatMap((input, i) => students.map(({ id: studentId, session }) => {
      const { id } = create('/assign', { studentId, taskId: i + 1, version: 1 })
      // Deliberately reuse the same request ID across students to check per-user scope.
      const body = { id, _viewer: studentId, kind: 'submit', input, requestId: 'benchmark-submit-' + i }
      return { session, body }
    }))
  } finally { store.close() }
}

function submit(store, { session, body }) {
  const result = store.handle(session, 'POST', '/act', body)
  assert.equal(result.kind, 'correct')
  assert.equal(result.assignment.studentId, body._viewer)
  assert.equal(result.assignment.id, body.id)
  assert.ok(result.assignment.state.xp > 0)
  return JSON.stringify(result)
}

function runWorker() {
  const { path, jobs } = workerData
  const store = openStore(path)
  parentPort.once('message', () => {
    let results
    try {
      results = jobs.map(job => {
        const start = performance.now()
        const response = submit(store, job)
        return { id: job.body.id, response, ms: performance.now() - start }
      })
    } finally { store.close() }
    parentPort.postMessage({ results })
  })
  parentPort.postMessage({ ready: true })
}

async function run(path, jobs, count) {
  const lanes = Array.from({ length: count }, () => [])
  for (const [i, job] of jobs.entries()) {
    lanes[2 * i % count].push(job)
    lanes[(2 * i + 1) % count].push(job)
  }
  const workers = []
  let timer
  try {
    return await new Promise((resolve, reject) => {
      let ready = 0, finished = 0, start, elapsed
      const results = []
      timer = setTimeout(() => reject(new Error('Benchmark timeout')), 45000)
      for (const lane of lanes) {
        const worker = new Worker(new URL(import.meta.url), { workerData: { path, jobs: lane } })
        workers.push(worker)
        let delivered = false
        worker.once('error', reject)
        worker.once('exit', code => {
          if (code !== 0 || !delivered) reject(new Error('Worker stopped early'))
          else if (++finished === count) resolve({ results, elapsed })
        })
        worker.on('message', message => {
          if (message.ready) {
            if (++ready === count) {
              start = performance.now()
              for (const w of workers) w.postMessage('submit')
            }
          } else {
            delivered = true
            results.push(...message.results)
            elapsed = performance.now() - start
          }
        })
      }
    })
  } finally {
    clearTimeout(timer)
    await Promise.allSettled(workers.filter(worker => worker.threadId !== -1).map(worker => worker.terminate()))
  }
}

function check(path, jobs, results) {
  assert.equal(results.length, jobs.length * 2)
  const store = openStore(path)
  try {
    for (const job of jobs) {
      const matching = results.filter(r => r.id === job.body.id)
      assert.equal(matching.length, 2)
      assert.equal(matching[0].response, matching[1].response)
      assert.equal(submit(store, job), matching[0].response)
      assert.throws(() => store.handle(job.session, 'POST', '/act', { ...job.body, kind: 'skip' }),
        error => error.status === 409)
    }
  } finally { store.close() }
  const db = new DatabaseSync(path, { readOnly: true })
  try {
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok')
    assert.equal(db.prepare('PRAGMA foreign_key_check').get(), undefined)
    const scalar = sql => Object.values(db.prepare(sql).get())[0]
    assert.equal(scalar('SELECT count(*) FROM attempts'), jobs.length)
    assert.equal(scalar('SELECT count(*) FROM receipts'), jobs.length)
    const query = db.prepare(`
      SELECT a.student_id, a.state, e.kind, e.input, r.result
      FROM assignments a JOIN attempts e ON a.id=e.assignment_id
      JOIN receipts r ON r.user_id=a.student_id AND r.request_id=?
      WHERE a.id=?`)
    for (const { body } of jobs) {
      const row = query.get(body.requestId, body.id)
      assert.equal(row.student_id, body._viewer)
      assert.equal(row.kind, 'correct')
      assert.deepEqual(JSON.parse(row.input), body.input)
      const state = JSON.parse(row.state)
      assert.equal(state.status, 'correct')
      assert.equal(state.xp, JSON.parse(row.result).assignment.state.xp)
    }
    return scalar('SELECT sqlite_version()')
  } finally { db.close() }
}

async function trial(workers) {
  const dir = mkdtempSync(join(import.meta.dirname, '.burst-'))
  const path = join(dir, 'trial.sqlite')
  try {
    const jobs = prepare(path)
    const { results, elapsed } = await run(path, jobs, workers)
    const sqlite = check(path, jobs, results)
    const times = results.map(r => r.ms).sort((a, b) => a - b)
    const percentile = p => Number(times[Math.ceil(times.length * p / 100) - 1].toFixed(2))
    return {
      workers, sqlite, students: classSize, submissions: jobs.length, retries: jobs.length,
      verifiedReplaysAfterReopen: jobs.length, rejectedChanges: jobs.length,
      elapsedMs: Math.round(elapsed), requestsPerSecond: Math.round(results.length * 1000 / elapsed),
      latencyMs: { p50: percentile(50), p95: percentile(95), p99: percentile(99), max: percentile(100) }
    }
  } finally {
    for (const suffix of ['', '-journal', '-wal', '-shm']) {
      try { unlinkSync(path + suffix) } catch (error) { if (error.code !== 'ENOENT') throw error }
    }
    rmdirSync(dir)
  }
}

if (!isMainThread && workerData?.jobs) runWorker()
else if (import.meta.main) {
  try {
    assert.equal(process.argv.length, 2, 'This synthetic benchmark takes no arguments')
    const trials = [await trial(1), await trial(4)]
    console.log(JSON.stringify({ result: 'PASS', deployment: 'NO_GO', node: process.versions.node, trials }, null, 2))
  } catch (error) {
    const reason = error.errcode === 5 ? 'SQLITE_BUSY' : error.code ?? 'worker or timeout'
    console.error(JSON.stringify({ result: 'FAIL', deployment: 'NO_GO', reason }))
    process.exitCode = 1
  }
}
