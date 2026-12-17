import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
test('Migracja, ponowny import po RSPO, wycofanie wadliwej partii i przywrócenie kopii', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'dk-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'base.sqlite')
  const old = new DatabaseSync(file)
  old.exec(`
 CREATE TABLE users(id INTEGER PRIMARY KEY,name TEXT,email TEXT UNIQUE,salt TEXT,password BLOB);
 CREATE TABLE schools(id INTEGER PRIMARY KEY,name TEXT,city TEXT,address TEXT,site TEXT,email TEXT,phone TEXT,UNIQUE(name,city,address));
 CREATE TABLE classes(id INTEGER PRIMARY KEY,school INTEGER REFERENCES schools,name TEXT,start INTEGER,end INTEGER,UNIQUE(school,name,start,end));
 CREATE TABLE members(cid INTEGER REFERENCES classes,uid INTEGER REFERENCES users,PRIMARY KEY(cid,uid));
 CREATE TABLE teachers(id INTEGER PRIMARY KEY,cid INTEGER,name TEXT,subject TEXT);
 INSERT INTO users VALUES(1,'Adam','test@example.org',NULL,NULL);
 INSERT INTO schools VALUES(10,'SP 1','Kraków','Rynek','','','');
 INSERT INTO classes VALUES(1,10,'VIII B',1989,1997);
 INSERT INTO teachers VALUES(1,1,'Anna','Fizyka');
 INSERT INTO members VALUES(1,1);`)
  old.close()
  const run = (args, input) =>
    spawnSync(process.execPath, args, {
      env: { ...process.env, DK_DB: file },
      input,
      encoding: 'utf8',
    })
  const header = 'rspo,name,city,address,site\n'
  for (const name of ['Stara szkoła', 'Nowa szkoła', 'Nowa szkoła']) {
    const result = run(
      ['ops/import.js'],
      header + '324,' + name + ',Poznań,Rynek,www.example.org',
    )
    assert.equal(result.status, 0, result.stderr)
  }
  assert.notEqual(
    run(['ops/import.js'], header + '325,X,Łódź,2,\n325,Y,Gdynia,2,').status,
    0,
  )
  const copy = join(dir, 'backup.sqlite')
  const result = run(['ops/backup.js', copy])
  assert.equal(result.status, 0, result.stderr)
  const restored = new DatabaseSync(copy)
  assert.equal(restored.prepare('SELECT owner FROM classes').get().owner, 1)
  assert.equal(restored.prepare('SELECT name FROM staff').get().name, 'Anna')
  const rows = restored
    .prepare('SELECT * FROM schools WHERE rspo IS NOT NULL')
    .all()
  assert.equal(rows.length, 1)
  assert.equal(rows[0].aliases, 'Stara szkoła')
  assert.equal(rows[0].name, 'Nowa szkoła')
  assert.equal(restored.prepare('PRAGMA user_version').get().user_version, 8)
  const legacy = restored
    .prepare('SELECT nickname,searchable FROM users WHERE id=1')
    .get()
  assert.equal(legacy.nickname, '')
  assert.equal(legacy.searchable, 1)
  assert.deepEqual(restored.prepare('PRAGMA foreign_key_check').all(), [])
  for (const table of [
    'groups',
    'group_members',
    'group_requests',
    'topic_watches',
  ]) {
    assert.equal(restored.prepare('SELECT count(*) n FROM ' + table).get().n, 0)
  }
  restored.close()
})
