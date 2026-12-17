import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { readFileSync } from 'node:fs'
process.env.DK_DB = ':memory:'
const { handle } = await import('./server.js')

function browser() {
  let cookie = ''
  return async (action, data = {}, expected = 200) => {
    const req = Readable.from([Buffer.from(JSON.stringify(data))])
    req.url = action.startsWith('/') ? action : '/api/' + action
    req.method = action.startsWith('/') ? 'GET' : 'POST'
    req.headers = { 'content-type': 'application/json', cookie }
    let body
    const res = {
      statusCode: 200,
      setHeader(key, value) {
        if (key === 'Set-Cookie') cookie = value.split(';')[0]
      },
      end(value) {
        body = value
      },
    }
    await handle(req, res)
    assert.equal(
      res.statusCode,
      expected,
      action + ' ' + String(body).slice(0, 100),
    )
    return Buffer.isBuffer(body) || body instanceof Uint8Array
      ? body
      : JSON.parse(body)
  }
}

test('Forum grupy jest dostępne tylko od przyjęcia do wykluczenia', async () => {
  const owner = browser(),
    member = browser(),
    pending = browser()
  for (const [client, name] of [
    [owner, 'Ewa'],
    [member, 'Jan'],
    [pending, 'Adam'],
  ])
    await client('register', {
      name,
      email: name + '@example.com',
      password: 'test-password',
    })
  const { id: school } = await owner('school', {
    name: 'SP 1',
    city: 'Gdynia',
    address: 'Morska 1',
  })
  for (const client of [owner, member, pending])
    await client('alumni', { school })
  const { id } = await owner('createGroup', { school, name: 'Koło teatralne' })
  const target = (await member('state')).uid
  await member('joinGroup', { id })
  await pending('joinGroup', { id })
  await owner('decideGroup', { id, target, accept: true })
  const post = {
    scope: 'group',
    target: id,
    title: 'Próba',
    body: 'Piątek o 18',
    pinned: true,
  }
  await member('post', post, 403)
  const { path } = await owner('post', post)
  const topic = Number(path.split('/')[1])
  const reply = { scope: 'topic', target: topic, body: 'Pasuje' }
  const watch = { target: topic, mode: 'follow' }
  const overview = async (client) =>
    (await client('state', { page: 'group', id })).discussion
  const thread = async (client) =>
    (await client('state', { page: 'topic', id: topic })).discussion
  const count = async (client) =>
    (await client('state')).notices.filter((n) => n.path === path).length
  const denied = async (client) => {
    assert.equal(await overview(client), null)
    assert.equal(await thread(client), null)
    assert.equal(await count(client), 0)
    await client('post', { ...post, pinned: false }, 403)
    await client('post', reply, 403)
    await client('watchTopic', watch, 403)
    await client('report', { kind: 'post', target: topic, reason: 'test' }, 403)
  }
  await denied(pending)
  assert.equal((await overview(member)).rows[0].pinned, 1)
  assert.equal(await count(member), 1)
  await member('watchTopic', watch)
  await owner('post', reply)
  assert.equal(await count(member), 2)
  await member('watchTopic', { ...watch, mode: 'mute' })
  await owner('post', reply)
  assert.equal(await count(member), 2)
  await member('post', reply)
  const comment = (await thread(member)).rows[0].id
  assert.equal(await count(owner), 1)
  await member('watchTopic', watch)
  await owner('excludeGroup', { id, target })
  await denied(member)
  await member('deletePost', { id: comment }, 403)
  await owner('post', reply)
  await denied(member)
  await member('joinGroup', { id })
  await owner('decideGroup', { id, target, accept: true })
  assert.equal(await count(member), 2)
  assert.equal((await thread(member)).rows.length, 4)
})
