import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'

process.env.DK_DB = ':memory:'
const { handle } = await import('./server.js')

test('Korekta podpisu i roku zachowuje zdjęcie, pinezki i rozmowę', async (t) => {
  const server = createServer(handle)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const origin = 'http://127.0.0.1:' + server.address().port
  async function account(name) {
    let cookie = ''
    async function api(action, body, status = 200) {
      const response = await fetch(origin + '/api/' + action, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify(body),
      })
      const data = await response.json()
      assert.equal(response.status, status, action + ': ' + data.error)
      if (response.headers.has('set-cookie'))
        cookie = response.headers.get('set-cookie').split(';')[0]
      return data
    }
    const { id } = await api('register', {
      name,
      email: name + '@example.org',
      password: 'test-password',
    })
    return { api, id, cookie }
  }
  const author = await account('Anna')
  const viewer = await account('Jan')
  const file = readFileSync('public/class.jpg')
  const { id } = await author.api('upload', {
    title: 'Wycieczka',
    year: 1998,
    data: file.toString('base64'),
  })
  await author.api('tag', { id, target: author.id, x: 25, y: 35 })
  await viewer.api('post', { scope: 'photo', target: id, body: 'To był 1997!' })
  const edit = { id, title: 'Wycieczka do Łodzi', year: 1997 }
  await viewer.api('editPhoto', edit, 403)
  await author.api('editPhoto', { ...edit, year: 1799 }, 400)
  await author.api('editPhoto', { ...edit, title: '  ' }, 400)
  const read = () => viewer.api('state', { page: 'photo', id })
  const before = await read()
  assert.equal(before.photos[0].year, 1998)
  await author.api('editPhoto', edit)
  const after = await read()
  assert.deepEqual(after.photos, [{ ...before.photos[0], ...edit }])
  assert.equal(after.tags[0].target, author.id)
  assert.deepEqual(after.tags, before.tags)
  assert.equal(after.discussion.rows[0].body, 'To był 1997!')
  const response = await fetch(origin + '/photo/' + id, {
    headers: { cookie: viewer.cookie },
  })
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), file)
})
