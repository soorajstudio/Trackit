import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
test('owner isolation, ordered round-trip, rollback and stale revisions', async () => {
  const db = new PGlite()
  const a = '00000000-0000-4000-8000-000000000001',
    b = a.slice(0, -1) + '2'
  await db.exec(`create schema auth; create role authenticated; create role anon;
 create table auth.users(id uuid primary key); insert into auth.users values ('${a}'),('${b}');
 create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;
 grant usage on schema auth to authenticated;`)
  await db.exec(readFileSync('supabase/trackit.sql', 'utf8'))
  await db.exec('set role anon')
  await assert.rejects(db.query('select trackit_read()'), /permission denied/)
  await db.exec(`set role authenticated;set test.uid='${a}'`)
  const data = {
    tasks: [{ id: '2' }, { id: '1' }],
    categories: [],
    trash: [],
    items: [],
    transactions: [],
    knowledge: [],
    links: [],
    prefs: { name: 'test' },
  }
  const save = (n, o) => db.query('select trackit_save($1,$2)', [n, JSON.stringify(o)])
  const read = async () => (await db.query('select trackit_read() as doc')).rows[0].doc
  await save(0, data)
  assert.deepEqual(await read(), { workspace: data, revision: 1 })
  await assert.rejects(save(0, data), /trackit_conflict/)
  await assert.rejects(save(1, { ...data, tasks: [{}] }))
  assert.equal((await read()).revision, 1)
  await db.exec(`set test.uid='${b}'`)
  assert.equal(await read(), null)
  assert.equal((await db.query('select * from trackit_records')).rows.length, 0)
  await assert.rejects(
    db.exec(`insert into trackit_workspaces(owner_id) values ('${a}')`),
    /row-level security/,
  )
  await save(0, data)
  await db.exec(`set test.uid='${a}'`)
  await save(1, { ...data, tasks: [] })
  assert.deepEqual((await read()).workspace.tasks, [])
  await db.close()
})
