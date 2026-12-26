import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync, constants as sql } from 'node:sqlite'
import { cleanTask, split } from '../server/check.mjs'
import { exportBank, exportProgress } from '../server/export.mjs'

const json = JSON.stringify
const schema = n => readFileSync(new URL(`../server/00${n}.sql`, import.meta.url), 'utf8')
function memory(t, version = 2, options = {}) {
  const db = new DatabaseSync(':memory:', options)
  t.after(() => db.close())
  for (let n = 1; n <= version; n++) db.exec(schema(n))
  return db
}

const base = {
  title: 'Speed Δ', topic: 'Motion', level: 2, text: 'BODY_ONLY',
  hints: ['HINT_ONLY'], solution: 'SOLUTION_ONLY', type: 'number', answer: 823.75, tolerance: 0.125
}
const choice = {
  ...base, title: 'Circuit', topic: 'Current', type: 'choice',
  options: ['OPTION_A', 'OPTION_B', 'OPTION_C'], correct: [0, 2], multiple: true
}
const parts = {
  ...base, title: 'Two parts', parts: [{ label: 'Part A', answer: 0 }, { label: 'Part B', answer: -3, tolerance: 0.01 }]
}
function addTask(db, id, published, tasks) {
  db.prepare('INSERT INTO tasks VALUES (?,?,NULL)').run(id, tasks.length)
  tasks.forEach((task, i) => {
    const [pub, priv] = split(cleanTask(task))
    db.prepare('INSERT INTO revisions VALUES (?,?,?,?,?)').run(id, i + 1, json(pub), json(priv), 100 + i)
  })
  db.prepare('UPDATE tasks SET published=? WHERE id=?').run(published, id)
}
function fixture(t, version) {
  const db = memory(t, version)
  db.exec(`BEGIN;
    INSERT INTO users VALUES (1,'teacher','ACCOUNT_1',0),(2,'student','ACCOUNT_2',1),
      (3,'student','ACCOUNT_3',0),(4,'student','ACCOUNT_4',0);`)
  addTask(db, 17, 2, [base, { ...base, title: 'Speed revised', answer: 0 }, { ...base, title: 'DRAFT' }])
  addTask(db, 42, 1, [choice])
  addTask(db, 63, 1, [parts])
  addTask(db, 71, null, [{ ...choice, title: base.title, topic: base.topic, correct: [1], multiple: false }])
  addTask(db, 89, 1, [{ ...base, title: 'OTHER_ONLY' }])
  db.exec(`INSERT INTO assignments VALUES
    (1,2,17,1,'{"status":"correct","xp":9234,"hintsUsed":1,"answers":["RAW_ONLY"]}',10),
    (2,2,42,1,'{"status":"skipped","tried":[0,1]}',11),
    (3,2,63,1,'{}',12),
    (4,3,17,1,'{"status":"skipped"}',13),
    (5,3,89,1,'{"status":"correct"}',14),
    (6,2,17,2,'{"status":"pending","okParts":[true,false]}',15);
    INSERT INTO attempts VALUES(1,1,'submit','["RAW_EVENT"]',9);
    INSERT INTO notebooks VALUES(2,'notes',1,'{"note":"NOTE_ONLY"}');
    INSERT INTO receipts VALUES(2,'synthetic','UNRELATED','{"result":"RECEIPT_ONLY"}');
    COMMIT;`)
  return db
}

// Enforce read boundaries independently of output comparisons, including on empty tables.
function restrict(db, bank) {
  db.exec('PRAGMA query_only=ON')
  const allowed = bank ? ['tasks','revisions'] : ['users','tasks','assignments','revisions','json_each']
  db.setAuthorizer((action, table, column) => {
    if (action === sql.SQLITE_SELECT || action === sql.SQLITE_FUNCTION) return sql.SQLITE_OK
    if (action === sql.SQLITE_PRAGMA && table === 'user_version' && column === null) return sql.SQLITE_OK
    if (action === sql.SQLITE_READ && allowed.includes(table) &&
        (bank || !['private','name','created','updated'].includes(column))) return sql.SQLITE_OK
    return sql.SQLITE_DENY
  })
}

const expected = {
  format: 'ddfizz.progress', version: 1, hideXp: true, partial: false,
  items: [
    { title: 'Speed Δ', topic: 'Motion', status: 'correct' },
    { title: 'Circuit', topic: 'Current', status: 'skipped' },
    { title: 'Two parts', topic: 'Motion', status: 'pending' },
    { title: 'Speed revised', topic: 'Motion', status: 'pending' }
  ]
}
for (const version of [1, 2]) {
  test(`schema ${version}: exact per-student projection and pinned labels`, t => {
    const db = fixture(t, version)
    restrict(db, false)
    assert.throws(() => db.prepare('SELECT private FROM revisions'))
    if (version === 2) assert.throws(() => db.prepare('SELECT * FROM credentials'))
    const out = exportProgress(db, 2)
    assert.deepEqual(out, expected)
    assert.doesNotMatch(json(out), /ONLY|RAW|ACCOUNT|DRAFT|PUBLISHED|9234|823\.75|answer|solution|hint|tolerance|tried|OPTION/)
    assert.deepEqual(exportProgress(db, 3), {
      ...expected, hideXp: false, items: [
        { title: 'Speed Δ', topic: 'Motion', status: 'skipped' },
        { title: 'OTHER_ONLY', topic: 'Motion', status: 'correct' }
      ]
    })
    assert.deepEqual(exportProgress(db, 4), { ...expected, hideXp: false, items: [] })
    for (const id of [1, 404, 0, -1, 1.5, '2', '2 OR 1', null, undefined, {}, 2 ** 53])
      assert.throws(() => exportProgress(db, id), /Student unavailable|positive student ID/)
  })

  test(`schema ${version}: teacher JSON restores all content, versions, pointers and timestamps`, t => {
    const db = fixture(t, version)
    const snapshot = db => [
      db.prepare('SELECT * FROM tasks ORDER BY id').all(),
      db.prepare('SELECT * FROM revisions ORDER BY task_id, version').all()
    ]
    const original = snapshot(db)
    restrict(db, true)
    assert.throws(() => db.prepare('SELECT * FROM users'))
    const bank = JSON.parse(json(exportBank(db)))
    assert.equal(bank.format, 'ddfizz.bank')
    assert.equal(bank.version, 1)
    assert.deepEqual(bank.issues, [])
    assert.deepEqual(bank.items.map(i => [i.id, i.head, i.published, i.draft]), [
      [17,3,2,3], [42,1,1,null], [63,1,1,null], [71,1,null,1], [89,1,1,null]
    ])
    assert.doesNotMatch(json(bank), /ACCOUNT|RAW|NOTE_ONLY|RECEIPT_ONLY|UNRELATED/)
    const copy = memory(t, version)
    copy.exec('BEGIN')
    for (const { id, published, revisions } of bank.items) {
      copy.prepare('INSERT INTO tasks VALUES(?,?,NULL)').run(id, revisions.length)
      for (const rev of revisions) {
        const [pub, priv] = split(cleanTask(rev.task))
        copy.prepare('INSERT INTO revisions VALUES(?,?,?,?,?)').run(id, rev.version, json(pub), json(priv), rev.created)
      }
      copy.prepare('UPDATE tasks SET published=? WHERE id=?').run(published, id)
    }
    copy.exec('COMMIT')
    assert.deepEqual(snapshot(copy), original)
    assert.deepEqual(exportBank(copy), bank)
  })
}

test('bad state, duplicate keys, missing revisions, draft assignments and nested labels are isolated', t => {
  const db = fixture(t)
  db.exec(`PRAGMA foreign_keys=OFF; PRAGMA ignore_check_constraints=ON;
    INSERT INTO assignments VALUES (7,2,17,3,'{}',0),(8,2,71,1,'{}',0),(9,2,900,1,'{}',0);
    UPDATE assignments SET state='{"status":"correct","status":"RAW_ONLY"}' WHERE id=2;
    UPDATE assignments SET state='broken' WHERE id=3;
    INSERT INTO assignments VALUES (10,2,89,1,'{"status":{"raw":"RAW_ONLY"}}',0);`)
  const insert = db.prepare('INSERT INTO revisions VALUES(?,1,?,?,0)')
  for (const [i, pub] of ['broken', 'null', '{"title":{"key":"RAW_ONLY"},"topic":"A"}',
    '{"title":"RAW_ONLY","title":"A","topic":"A"}', '{"title":"A","topic":["RAW_ONLY"]}'].entries()) {
    db.prepare('INSERT INTO tasks VALUES(?,1,1)').run(100 + i)
    insert.run(100 + i, pub, '{}')
    db.prepare("INSERT INTO assignments(student_id,task_id,version,state,updated) VALUES(2,?,1,'{}',0)").run(100 + i)
  }
  restrict(db, false)
  assert.deepEqual(exportProgress(db, 2), { ...expected, items: [expected.items[0],expected.items[3]], partial: true })
  assert.equal(exportProgress(db, 3).partial, false)
})

test('incomplete bank reports safe diagnostics while preserving valid history', t => {
  const db = fixture(t)
  db.exec(`PRAGMA foreign_keys=OFF; PRAGMA ignore_check_constraints=ON;
    DELETE FROM revisions WHERE task_id=17 AND version=2;
    INSERT INTO tasks VALUES (90,1,NULL),(91,1,1),(92,1,1),(93,1,1),(94,1,2),(95,1,1);
    INSERT INTO revisions VALUES (91,1,'{BROKEN_ONLY','{}',0),(92,1,'{}','null',0),
      (93,1,'{}','{}',9223372036854775807),(99,1,'{}','{}',0);
    INSERT INTO revisions SELECT 95,1,public,json_set(private,'$.secret','RAW_ONLY'),0
      FROM revisions WHERE task_id=42;`)
  restrict(db, true)
  const bank = exportBank(db)
  assert.deepEqual(bank.items[0].revisions.map(r => r.version), [1,3])
  assert.equal(bank.items[0].published, 2)
  assert.equal(bank.items[1].revisions[0].task.title, 'Circuit')
  for (const reason of ['invalid-metadata','invalid-content','invalid-pointers','orphan-revision','incomplete-history'])
    assert.ok(bank.issues.some(i => i.reason === reason))
  assert.deepEqual(bank.issues.filter(i => i.reason === 'incomplete-history').map(i => i.id), [17,90,91,92,93,95])
  assert.doesNotMatch(json(bank), /BROKEN_ONLY|RAW_ONLY|secret/)
})

test('empty bank and unsupported versions', t => {
  const db = memory(t, 2, { readBigInts: true })
  assert.deepEqual(exportBank(db), { format: 'ddfizz.bank', version: 1, items: [], issues: [] })
  db.exec('PRAGMA user_version=999')
  assert.throws(() => exportBank(db), /Unsupported/)
  assert.throws(() => exportProgress(db, 2), /Unsupported/)
})

test('no change to caller transaction, records or connection settings', t => {
  const db = fixture(t)
  db.exec('BEGIN; PRAGMA query_only=ON')
  const before = db.prepare('SELECT total_changes() AS n').get()
  assert.deepEqual(exportProgress(db, 2), expected)
  assert.deepEqual(exportBank(db).issues, [])
  assert.deepEqual(db.prepare('SELECT total_changes() AS n').get(), before)
  assert.equal(db.isTransaction, true)
  assert.equal(db.prepare('PRAGMA query_only').get().query_only, 1)
  db.exec('ROLLBACK')
})
