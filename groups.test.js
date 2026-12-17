import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'

process.env.DK_DB = ':memory:'
const { handle } = await import('./server.js')
const { one } = await import('./lib/db.js')
const { inGroup } = await import('./lib/groups.js')

function browser() {
  let cookie = ''
  return async (action, data = {}, expected = 200) => {
    const req = Readable.from([Buffer.from(JSON.stringify(data))])
    req.url = '/api/' + action
    req.method = 'POST'
    req.headers = { 'content-type': 'application/json', cookie }
    let body
    const res = {
      statusCode: 200,
      setHeader(key, value) {
        if (key === 'Set-Cookie') cookie = value.split(';')[0]
      },
      end(value) {
        body = JSON.parse(value)
      },
    }
    await handle(req, res)
    assert.equal(
      res.statusCode,
      expected,
      action + ' ' + String(body.error || ''),
    )
    return body
  }
}

const password = 'group-password'
async function member(name) {
  const api = browser()
  const { id } = await api('register', {
    name,
    email: name + '@example.org',
    password,
  })
  return { api, id }
}
const groups = async (api, page = 'groups', id = 0) =>
  (await api('state', { page, id })).groups

test('Grupa łączy klasy i absolwentów jednej szkoły, zachowując prywatność', async () => {
  const { api: anna, id: owner } = await member('Anna')
  const { api: jan, id: target } = await member('Jan')
  const { api: ewa, id: third } = await member('Ewa')
  const guest = browser()
  const school = 1,
    name = 'Chór'
  await guest('createGroup', { school, name }, 401)
  await anna('createGroup', { school, name }, 403)
  await anna('class', { school, name: 'A', start: 1992, end: 1996 })
  await anna('createGroup', { school, name, start: 1995 }, 400)
  await anna('createGroup', { school, name, start: 1995, end: 1990 }, 400)
  const { id, path } = await anna('createGroup', {
    school,
    name,
    start: 1992,
    end: 1995,
    description: 'Próby',
  })
  assert.equal(path, 'group/' + id)
  assert.equal(inGroup(owner, id), true)
  assert.deepEqual(await groups(guest, 'school', school), [])
  await jan('alumni', { school: 2 })
  assert.deepEqual(await groups(jan, 'group', id), [])
  await jan('joinGroup', { id }, 403)
  await jan('alumni', { school })
  assert.equal((await groups(jan, 'school', school))[0].description, 'Próby')
  assert.deepEqual(await groups(jan, 'school', 2), [])
  const { path: thread } = await anna('post', {
    scope: 'group',
    target: id,
    title: 'Próba',
    body: 'Sala 5',
  })
  const topic = Number(thread.split('/')[1])
  await jan('joinGroup', { id })
  assert.equal(
    (await jan('state', { page: 'topic', id: topic })).discussion,
    null,
  )
  await jan('post', { scope: 'topic', target: topic, body: 'test' }, 403)
  await jan('joinGroup', { id })
  const [pending] = await groups(jan)
  assert.equal(pending.status, 'pending')
  assert.deepEqual(pending.members, [])
  assert.deepEqual(pending.requests, [])
  assert.deepEqual((await groups(anna))[0].requests, [
    { id: target, name: 'Jan' },
  ])
  await jan('decideGroup', { id, target, accept: true }, 403)
  await anna('decideGroup', { id, target, accept: 'false' }, 400)
  await jan('alumni', { school, leave: true })
  await anna('decideGroup', { id, target, accept: true }, 403)
  await jan('class', { name: 'B', school, start: 1993, end: 1997 })
  await anna('decideGroup', { id, target, accept: true })
  assert.equal(inGroup(target, id), true)
  assert.equal(
    (await jan('state', { page: 'topic', id: topic })).discussion.topic.body,
    'Sala 5',
  )
  await ewa('alumni', { school })
  await ewa('joinGroup', { id })
  assert.deepEqual((await groups(jan))[0].requests, [])
  await anna('decideGroup', { id, target: third, accept: false })
  assert.equal((await groups(ewa))[0].status, 'none')
  await ewa('joinGroup', { id })
  await ewa('leaveGroup', { id })
  assert.deepEqual((await groups(anna))[0].requests, [])
  await anna('leaveGroup', { id }, 400)
  await jan('excludeGroup', { id, target: owner }, 403)
  await anna('transferGroup', { id, target: third }, 403)
  await jan('relate', { op: 'block', target: owner })
  assert.deepEqual((await groups(anna))[0].members[1], {
    id: target,
    name: 'Ukryty profil',
    hidden: true,
  })
  assert.equal((await groups(anna))[0].canDelete, false)
  assert.equal((await groups(jan))[0].members.length, 1)
  await anna('transferGroup', { id, target }, 403)
  await anna('excludeGroup', { id, target })
  assert.equal(
    (await jan('state', { page: 'topic', id: topic })).discussion,
    null,
  )
  await jan('joinGroup', { id }, 403)
  await jan('relate', { op: 'unblock', target: owner })
  await jan('joinGroup', { id })
  await anna('decideGroup', { id, target, accept: true })
  await anna('transferGroup', { id, target })
  await jan('excludeGroup', { id, target: owner })
  assert.equal(inGroup(owner, id), false)
  assert.equal((await groups(jan))[0].canDelete, true)
  assert.equal((await jan('leaveGroup', { id })).path, 'school/' + school)
  assert.deepEqual(await groups(anna), [])
})

test('Po usunięciu konta grupa przechodzi na następcę albo znika wraz z dyskusją', async () => {
  const { api: a } = await member('Ala')
  const { api: b, id: target } = await member('Bartek')
  const school = 3
  for (const client of [a, b]) await client('alumni', { school })
  const { id } = await a('createGroup', { school, name: 'Koło' })
  await b('joinGroup', { id })
  await a('decideGroup', { id, target, accept: true })
  await b('alumni', { school, leave: true })
  assert.equal((await groups(b))[0].status, 'member')
  await a('erase', { password })
  assert.equal((await groups(b))[0].owner, true)
  const { path } = await b('post', {
    scope: 'group',
    target: id,
    title: 'Spotkanie',
    body: 'Piątek',
  })
  const topic = Number(path.split('/')[1])
  await b('post', { scope: 'topic', target: topic, body: 'Sala 2' })
  await b('erase', { password })
  assert.equal(one('SELECT id FROM groups WHERE id=?', id), undefined)
  assert.equal(
    one(
      "SELECT id FROM posts WHERE id=? OR (scope='topic' AND target=?)",
      topic,
      topic,
    ),
    undefined,
  )
})
