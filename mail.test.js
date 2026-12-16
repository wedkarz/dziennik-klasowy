import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer as smtp } from 'node:net'
import { createServer as http } from 'node:http'
import { once } from 'node:events'

test('Produkcja wymaga kodu z SMTP. Reset wygasza sesje i działa jeden raz', async (t) => {
  const messages = []
  const mailbox = smtp((socket) => {
    socket.write('220 localhost SMTP\r\n')
    let buffer = '',
      message = null
    socket.on('data', (data) => {
      buffer += data.toString()
      while (buffer.includes('\r\n')) {
        const end = buffer.indexOf('\r\n'),
          line = buffer.slice(0, end)
        buffer = buffer.slice(end + 2)
        if (message !== null) {
          if (line !== '.') {
            message += line + '\n'
            continue
          }
          messages.push(
            message
              .replace(/=\n/g, '')
              .replace(/=([A-F0-9]{2})/g, (_, n) =>
                String.fromCharCode(parseInt(n, 16)),
              ),
          )
          message = null
        } else if (line === 'DATA') {
          message = ''
          socket.write('354 Send data\r\n')
          continue
        } else if (line === 'QUIT') {
          socket.end('221 bye\r\n')
          return
        }
        socket.write('250 OK\r\n')
      }
    })
  }).listen(0, '127.0.0.1')
  await once(mailbox, 'listening')
  t.after(() => mailbox.close())
  Object.assign(process.env, {
    DK_DB: ':memory:',
    NODE_ENV: 'production',
    ORIGIN: 'https://example.org',
    SMTP_URL: 'smtp://127.0.0.1:' + mailbox.address().port,
    MAIL_FROM: 'test@example.org',
  })
  const { handle } = await import('./server.js')
  const server = http(handle).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  let cookie = ''
  const api = async (action, data, status = 200) => {
    const response = await fetch(
      'http://127.0.0.1:' + server.address().port + '/api/' + action,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie,
          origin: process.env.ORIGIN,
        },
        body: JSON.stringify(data),
      },
    )
    assert.equal(response.status, status)
    if (response.headers.has('set-cookie')) {
      const header = response.headers.get('set-cookie')
      assert.match(header, /Secure/)
      cookie = header.split(';')[0]
    }
    return response.json()
  }
  const auth = {
    email: 'test@example.org',
    password: 'onlytest123',
    name: 'Test',
  }
  assert.ok((await api('register', auth)).verification)
  await api('register', { ...auth, code: 'bad' }, 400)
  await api('register', {
    ...auth,
    code: messages[0].match(/\b\d{8}\b/g).at(-1),
  })
  await api('forgot', auth)
  for (let i = 0; i < 100 && messages.length < 2; i++)
    await new Promise((r) => setTimeout(r, 20))
  const reset = {
    code: messages[1].match(/reset\/([a-f0-9]{64})/)[1],
    password: 'changed-password',
  }
  await api('reset', reset)
  assert.equal((await api('state', {})).uid, 0)
  await api('reset', reset, 400)
  await api('login', { ...auth, password: reset.password })
})
