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
test('Rozmowy, spotkania i zdjęcia trzech użytkowników', async () => {
  const anna = browser(),
    jan = browser(),
    ola = browser()
  const account = (name) => ({
    name,
    email: name + '@example.com',
    password: 'test-password',
  })
  for (const [client, name] of [
    [anna, 'Anna'],
    [jan, 'Jan'],
    [ola, 'Ola'],
  ])
    await client('register', account(name))
  const { id: school } = await anna('school', {
    name: 'SP 1',
    city: 'Gdynia',
    address: 'Morska 1',
  })
  const { id: cid } = await anna('class', {
    school,
    name: '6B',
    start: 1992,
    end: 1998,
  })
  await jan('join', { cid })
  await anna('teacher', { cid, name: 'Ala K.', subject: 'Fizyka' })
  await anna('send', { cid, body: 'Hej', after: 0 })
  assert.equal((await jan('chat', { cid, after: 0 }))[0].body, 'Hej')
  await ola('chat', { cid, after: 0 }, 403)
  await jan('send', { recipient: 1, body: 'Prywatna', after: 0 })
  assert.equal(
    (await anna('chat', { recipient: 2, after: 0 }))[0].body,
    'Prywatna',
  )
  assert.deepEqual(await ola('chat', { recipient: 2, after: 0 }), [])
  await anna('event', {
    cid,
    title: 'Zjazd',
    place: 'Rynek',
    date: new Date(Date.now() + 86400000).toISOString(),
  })
  await jan('rsvp', { cid, event: 1, yes: true })
  const data = readFileSync('public/class.jpg').toString('base64')
  for (const scope of [{ cid }, { school }, {}])
    await anna('upload', { ...scope, title: 'Zdjęcie', year: 1998, data })
  const state = await jan('state')
  assert.equal(state.attending.length, 2)
  assert.equal(state.teachers.length, 1)
  assert.equal(state.photos.length, 3)
  assert.equal((await ola('state')).events.length, 0)
  assert.equal(Buffer.from(await jan('/photo/1')).toString('base64'), data)
  await ola('/photo/1', {}, 403)
  await jan('logout')
  await jan('/photo/3', {}, 403)
  assert.equal((await jan('state')).photos.length, 1)
  await jan('login', account('Jan'))
  assert.equal((await jan('state')).uid, 2)
})
test('Prywatny profil i usunięcie konta', async () => {
  const user = browser(),
    other = browser()
  const auth = {
    email: 'private@example.org',
    name: 'Pola',
    password: 'test-password',
  }
  const { id } = await user('register', auth)
  await other('login', { email: 'Jan@example.com', password: 'test-password' })
  await user('edit', { name: 'Pola', privacy: 'private', former: 'Nowak' })
  assert.equal(
    (await other('state')).users.some((u) => u.id === id),
    false,
  )
  await user('erase', { password: 'bad' }, 400)
  await user('erase', auth)
  await user('login', auth, 400)
})
test('Zatwierdzanie, zmiana trybu i jednorazowe zaproszenie', async () => {
  const owner = browser(),
    guest = browser()
  const auth = {
    email: 'role@example.org',
    password: 'test-password',
    name: 'Ela',
  }
  const { id: target } = await guest('register', auth)
  await owner('login', { email: 'Jan@example.com', password: auth.password })
  const { id: cid } = await owner('class', {
    school: 1,
    name: '7B',
    start: 1988,
    end: 1995,
    mode: 'moderated',
  })
  await guest('join', { cid })
  await guest('chat', { cid, after: 0 }, 403)
  await guest('decide', { cid, target, accept: true }, 403)
  await owner('decide', { cid, target, accept: true })
  await guest('chat', { cid, after: 0 })
  await guest('leave', { cid })
  await owner('mode', { cid, mode: 'private' })
  await guest('join', { cid }, 403)
  const { invite: code } = await owner('invite', { cid })
  await guest('redeem', { code })
  await guest('redeem', { code }, 400)
})
test('Zaproszenie, prywatność dla znajomych i blokowanie', async () => {
  const a = browser(),
    b = browser()
  const auth = { password: 'test-password', name: 'Test' }
  const { id: first } = await a('register', { ...auth, email: 'a@example.org' })
  const { id: second } = await b('register', {
    ...auth,
    email: 'b@example.org',
  })
  await a('relate', { target: second, op: 'request' })
  await b('relate', { target: first, op: 'accept' })
  await a('edit', {
    name: 'Kasia',
    former: 'Nowak',
    city: 'Łódź',
    privacy: 'friends',
  })
  assert.deepEqual((await b('state', { q: 'nowak lodz' })).results.users, [
    first,
  ])
  await b('relate', { target: first, op: 'block' })
  await a('send', { recipient: second, body: 'test', after: 0 }, 400)
  assert.deepEqual((await b('state', { q: 'nowak lodz' })).results.users, [])
})
test('Widoczność albumów i zgoda oznaczonej osoby', async () => {
  const a = browser(),
    b = browser()
  const auth = { password: 'test-password' }
  await a('login', { ...auth, email: 'Anna@example.com' })
  const { id: target } = await b('login', { ...auth, email: 'Jan@example.com' })
  const { id: album } = await a('album', {
    name: 'Pamiątki',
    privacy: 'private',
    cid: 1,
  })
  const { id } = await a('upload', {
    data: readFileSync('public/class.jpg').toString('base64'),
    title: 'Grupa',
    year: 1997,
    album,
    cid: 1,
  })
  await b('/photo/' + id, {}, 403)
  await a('album', { id: album, name: 'Pamiątki', privacy: 'group' })
  await a('tag', { id, target, x: 50, y: 50 })
  const { tags } = await b('state', { page: 'photo', id })
  await b('tagDecision', { id, tag: tags[0].id, accept: true })
  assert.equal((await a('state', { page: 'photo', id })).tags[0].accepted, 1)
})
test('Wątki klasowe i dyskusja pod fotografią', async () => {
  const a = browser(),
    b = browser()
  await a('login', { email: 'Anna@example.com', password: 'test-password' })
  await b('login', { email: 'Ola@example.com', password: 'test-password' })
  const { path } = await a('post', {
    scope: 'class',
    target: 1,
    title: 'Wycieczka',
    body: 'Pamiętacie?',
    pinned: true,
  })
  const id = Number(path.split('/')[1])
  await b('post', { scope: 'topic', target: id, body: 'spam' }, 403)
  await a('post', { scope: 'topic', target: id, body: 'Tak' })
  assert.equal(
    (await a('state', { page: 'topic', id })).discussion.rows.length,
    1,
  )
  await b('post', { scope: 'photo', target: 1, body: 'spam' }, 403)
})
test('Załączniki i odczyt wiadomości', async () => {
  const a = browser(),
    b = browser(),
    other = browser()
  const auth = { password: 'test-password' }
  await a('login', { ...auth, email: 'Anna@example.com' })
  await b('login', { ...auth, email: 'Jan@example.com' })
  const data = readFileSync('public/class.jpg').toString('base64')
  const sent = await a('send', { recipient: 2, data, after: 0 })
  const url = '/attachment/' + sent.at(-1).id
  await other(url, {}, 403)
  assert.ok((await b('state')).unread.some((r) => r.room === 'dm/1'))
  await b('chat', { recipient: 1, after: 0 })
  assert.ok(!(await b('state')).unread.some((r) => r.room === 'dm/1'))
  assert.equal(Buffer.from(await b(url)).toString('base64'), data)
})
test('Głosowanie i ponowne potwierdzenie terminu', async () => {
  const a = browser(),
    b = browser()
  await a('login', { email: 'Anna@example.com', password: 'test-password' })
  await b('login', { email: 'Jan@example.com', password: 'test-password' })
  const cid = 1
  const { id: event } = await a('event', {
    cid,
    title: 'Spotkanie',
    place: 'Park',
    date: new Date(Date.now() + 3600000).toISOString(),
  })
  await b('propose', {
    cid,
    event,
    place: 'Rynek',
    date: new Date(Date.now() + 7200000).toISOString(),
  })
  const option = (await a('state')).options.find(
    (o) => o.event === event && o.place === 'Rynek',
  ).id
  await b('vote', { cid, event, option })
  await b('choose', { cid, event, option }, 403)
  await a('choose', { cid, event, option })
  assert.ok(
    (await a('state')).reminders.some(
      (r) => r.id === event && r.place === 'Rynek',
    ),
  )
})
test('Zgłoszenie i decyzja wymagają odrębnych uprawnień', async () => {
  const a = browser(),
    b = browser()
  const auth = { password: 'test-password' }
  await a('login', { ...auth, email: 'Anna@example.com' })
  const { id } = await b('login', { ...auth, email: 'Jan@example.com' })
  await a('report', { kind: 'photo', target: 2, reason: 'Błędne zdjęcie' })
  await a('queue', {}, 403)
  const { run } = await import('./lib/db.js')
  run('UPDATE users SET admin=1 WHERE id=?', id)
  const [report] = await b('queue')
  await b('review', { id: report.id, decision: 'remove' })
  await a('/photo/2', {}, 403)
  assert.equal((await b('queue'))[0].reviewer, id)
  run('UPDATE users SET admin=0 WHERE id=?', id)
})
test('Przekazanie administracji i odwołanie dostępu do archiwum', async () => {
  const a = browser(),
    b = browser()
  const auth = { password: 'test-password' }
  const first = await a('login', { ...auth, email: 'Anna@example.com' })
  const second = await b('login', { ...auth, email: 'Jan@example.com' })
  const { id: cid } = await a('class', {
    school: 1,
    name: '7Z',
    start: 1995,
    end: 2002,
  })
  await b('join', { cid })
  await a('transfer', { cid, target: second.id })
  await a('exclude', { cid, target: second.id }, 403)
  await b('exclude', { cid, target: first.id })
  await a('chat', { cid, after: 0 }, 403)
})

test('Szkolny pseudonim, sama szkoła i niezależna widoczność w wynikach', async () => {
  const author = browser(),
    visitor = browser()
  const { id } = await author('register', {
    name: 'Anna',
    email: 'anna-discovery@example.org',
    password: 'test-password',
  })
  await visitor('register', {
    name: 'Piotr',
    email: 'piotr-discovery@example.org',
    password: 'test-password',
  })
  const { id: school } = await author('school', {
    name: 'Kopernik',
    city: 'Łódź',
    address: 'Parkowa 1',
  })
  await author('alumni', { school })
  const profile = {
    name: 'Anna',
    nickname: 'Sówka',
    former: 'Kowal',
    privacy: 'members',
  }
  await author('edit', profile)
  const search = async (q, page = 'people') =>
    (await visitor('state', { page, q })).results.users.includes(id)
  assert.ok(await search('sowka kopernik lodz Kowal'))
  await author('alumni', { school, leave: true })
  assert.equal(await search('sowka kopernik'), false)
  await author('alumni', { school })
  assert.equal(await search('anna-discovery@example.org'), false)
  await author('edit', { ...profile, searchable: 'no' })
  await author('edit', profile)
  assert.equal((await author('state')).searchable, false)
  assert.equal(await search('sowka kopernik', 'search'), false)
  assert.equal(await search(''), false)
  const roster = await visitor('state', { page: 'school', id: school })
  assert.ok(roster.alumni.some((a) => a.uid === id))
  await author('edit', { ...profile, searchable: 'yes', privacy: 'private' })
  assert.equal(await search('sowka'), false)
  await author('edit', { ...profile, searchable: 'yes' })
  assert.ok(await search('sowka'))
  await visitor('relate', { target: id, op: 'block' })
  assert.equal(await search('sowka'), false)
})
