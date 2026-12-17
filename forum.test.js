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

const author = browser(),
  reader = browser(),
  outsider = browser()
test.before(async () => {
  for (const [client, name] of [
    [author, 'Anna'],
    [reader, 'Jan'],
    [outsider, 'Ola'],
  ])
    await client('register', {
      name,
      email: name + '@example.com',
      password: 'test-password',
    })
})
test('Obserwacja bez odpowiedzi, wyciszenie po komentarzu i utrata dostępu', async () => {
  const { id: school } = await author('school', {
    name: 'SP 1',
    city: 'Gdynia',
    address: 'Morska 1',
  })
  const { id: cid } = await author('class', {
    school,
    name: '6B',
    start: 1992,
    end: 1998,
  })
  await reader('join', { cid })
  const { path } = await author('post', {
    scope: 'class',
    target: cid,
    title: 'Zjazd',
    body: 'Kiedy?',
  })
  const target = Number(path.split('/')[1])
  const watching = async (client) =>
    (await client('state', { page: 'topic', id: target })).discussion.topic
      .watching
  const watch = (client, mode) => client('watchTopic', { target, mode })
  const count = async (client) =>
    (await client('state')).notices.filter((n) => n.path === path).length
  const reply = (client) =>
    client('post', { scope: 'topic', target, body: 'W maju' })
  await outsider('watchTopic', { target, mode: 'follow' }, 403)
  await reader('watchTopic', { target, mode: 'unknown' }, 400)
  assert.equal(await watching(author), true)
  assert.equal(await watching(reader), false)
  await watch(reader, 'follow')
  await reply(author)
  assert.equal(await count(reader), 2)
  assert.equal(await count(author), 0)
  await watch(reader, 'mute')
  await reply(reader)
  assert.equal(await watching(reader), false)
  assert.equal(await count(author), 1)
  await reply(author)
  assert.equal(await count(reader), 2)
  await watch(reader, 'follow')
  await watch(author, 'mute')
  await reply(reader)
  assert.equal(await count(author), 1)
  await reply(author)
  assert.equal(await count(reader), 3)
  await reader('leave', { cid })
  await reply(author)
  assert.equal(await count(reader), 0)
  await reader('watchTopic', { target, mode: 'follow' }, 403)
  await reader('join', { cid })
  assert.equal(await count(reader), 3)
})
test('Komentarze na profilu, odczyt wybranych powiadomień i moderacja właściciela', async () => {
  const target = (await author('state')).uid
  const comment = () =>
    reader('post', { scope: 'profile', target, body: 'Pozdrawiam' })
  const notices = async () =>
    (await author('state')).notices.filter((n) => n.path === 'user/' + target)
  await comment()
  const [first] = await notices()
  assert.equal(first.seen, 0)
  await outsider('mark', { ids: [first.id] })
  assert.equal((await notices())[0].seen, 0)
  await comment()
  await author('mark', { ids: [first.id] })
  assert.deepEqual(
    (await notices()).map((n) => n.seen),
    [0, 1],
  )
  await author('mark', { ids: ['bad'] }, 400)
  const rows = async () =>
    (await author('state', { page: 'user', id: target })).discussion.rows
  const [{ id }] = await rows()
  await outsider('deletePost', { id }, 403)
  await author('deletePost', { id })
  assert.equal((await rows()).length, 1)
})
