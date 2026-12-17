import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { generateKeyPairSync, sign } from 'node:crypto'

test('Google, Facebook i hasło współdzielą konto. Łączenie wymaga potwierdzenia.', async (t) => {
  const app = createServer()
  app.listen(0, '127.0.0.1')
  await once(app, 'listening')
  const site = 'http://127.0.0.1:' + app.address().port
  Object.assign(process.env, {
    DK_DB: ':memory:',
    ORIGIN: site,
    NODE_ENV: 'development',
    GOOGLE_CLIENT_ID: 'google-test',
    GOOGLE_CLIENT_SECRET: 'google-secret',
    FACEBOOK_CLIENT_ID: 'facebook-test',
    FACEBOOK_CLIENT_SECRET: 'facebook-secret',
    SMTP_URL: '',
  })
  const { handle } = await import('./server.js')
  const { one } = await import('./lib/db.js')
  app.on('request', handle)
  t.after(() => app.close())
  const { publicKey, privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
  })
  const jwk = {
    ...publicKey.export({ format: 'jwk' }),
    kid: 'k',
    alg: 'RS256',
    use: 'sig',
  }
  let nonce,
    email = 'Person@gmail.com',
    google = 'abc',
    fb = '123',
    pin
  const request = globalThis.fetch
  t.mock.method(console, 'log', (...items) => {
    if (items[0] === 'Kod lokalny Dziennika:') pin = items[1]
  })
  const encode = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url')
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const dest = new URL(url)
    if (dest.hostname === 'oauth2.googleapis.com') {
      assert.ok(options.body.get('code_verifier'))
      const now = Math.floor(Date.now() / 1000)
      const body =
        encode({ alg: 'RS256', kid: 'k' }) +
        '.' +
        encode({
          sub: google,
          aud: 'google-test',
          name: 'Anna',
          email,
          email_verified: true,
          iat: now,
          exp: now + 300,
          nonce,
          iss: 'https://accounts.google.com',
        })
      const jwt =
        body +
        '.' +
        sign('sha256', Buffer.from(body), privateKey).toString('base64url')
      return Response.json({
        access_token: 'google-token',
        token_type: 'Bearer',
        id_token: jwt,
      })
    }
    if (dest.hostname === 'www.googleapis.com')
      return Response.json({ keys: [jwk] })
    if (dest.hostname === 'graph.facebook.com') {
      if (dest.pathname.endsWith('/me'))
        return Response.json({ id: fb, email, name: 'Ania' })
      return Response.json({ token_type: 'bearer', access_token: 'fb-token' })
    }
    throw Error('Unexpected request')
  })
  let cookie = ''
  const call = async (path, body, form = false) => {
    const res = await request(site + path, {
      redirect: 'manual',
      method: body ? 'POST' : 'GET',
      headers: {
        cookie,
        origin: site,
        'content-type': form
          ? 'application/x-www-form-urlencoded'
          : 'application/json',
      },
      body: body
        ? form
          ? new URLSearchParams(body)
          : JSON.stringify(body)
        : undefined,
    })
    for (const value of res.headers.getSetCookie()) cookie = value.split(';')[0]
    return res
  }
  const start = async (provider) => {
    const res = await call('/auth/' + provider)
    assert.equal(res.status, 302)
    const params = new URL(res.headers.get('location')).searchParams
    nonce = params.get('nonce')
    if (provider === 'google') assert.ok(params.get('code_challenge'))
    return (
      '/auth/' +
      provider +
      '/callback?code=ok&state=' +
      encodeURIComponent(params.get('state'))
    )
  }
  const api = async (action, body = {}) =>
    (await call('/api/' + action, body)).json()
  const first = await start('google')
  assert.equal((await call(first)).status, 303)
  const uid = (await api('state')).uid
  assert.ok(uid)
  assert.equal(one('SELECT email FROM users').email, 'person@gmail.com')
  assert.equal((await call(first)).status, 400)
  assert.ok((await api('setPassword', { password: 'test-password' })).message)
  await api('logout')
  const second = await start('facebook')
  assert.equal((await call(second)).status, 200)
  assert.ok(pin)
  assert.equal(one('SELECT count(*) n FROM identities').n, 1)
  await call('/auth/confirm', { pin: '00000000' }, true)
  assert.equal(one('SELECT count(*) n FROM identities').n, 1)
  assert.equal((await call('/auth/confirm', { pin }, true)).status, 303)
  assert.equal((await api('state')).uid, uid)
  email = undefined
  assert.equal((await call(await start('facebook'))).status, 303)
  assert.equal((await api('state')).uid, uid)
  email = 'person@gmail.com'
  assert.equal(
    (await api('login', { email, password: 'test-password' })).id,
    uid,
  )
  assert.equal((await call(await start('google'))).status, 303)
  assert.equal((await api('state')).uid, uid)
  // Cross the next rate-limit window before testing invalid callbacks.
  const now = Date.now()
  t.mock.method(Date, 'now', () => now + 61000)
  google = 'other'
  assert.equal((await call(await start('google'))).status, 400)
  assert.equal(one('SELECT count(*) n FROM users').n, 1)
  email = 'other@gmail.com'
  const bad = await start('google')
  assert.equal((await call(bad + 'wrong')).status, 400)
  nonce = 'bad'
  assert.equal((await call(bad)).status, 400)
  fb = 'missing-email'
  email = undefined
  assert.equal((await call(await start('facebook'))).status, 400)

  email = 'Local@gmail.com'
  const local = { email, password: 'test-password', name: 'Local' }
  assert.equal((await api('register', local)).verification, true)
  const localId = (await api('register', { ...local, code: pin })).id
  assert.ok(localId)
  await api('logout')
  email = email.toLowerCase()
  assert.equal((await call(await start('google'))).status, 200)
  assert.equal((await call('/auth/confirm', { pin }, true)).status, 303)
  assert.equal((await api('state')).uid, localId)
  assert.equal(one('SELECT count(*) n FROM users').n, 2)
  assert.equal((await api('erase', { password: local.password })).path, 'home')
  assert.equal(
    one('SELECT count(*) n FROM identities WHERE uid=?', localId).n,
    0,
  )
})
