import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'

const server = createServer()
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port
Object.assign(process.env, {
  DK_DB: ':memory:',
  NODE_ENV: 'development',
  ORIGIN: origin,
  SMTP_URL: '',
  FACEBOOK_CLIENT_ID: 'test',
  FACEBOOK_CLIENT_SECRET: 'test',
  GOOGLE_CLIENT_ID: 'test',
  GOOGLE_CLIENT_SECRET: 'test',
})
const { handle } = await import('../server.js')
server.on('request', handle)
const browser = await chromium.launch({ executablePath: process.env.CHROME })
const log = console.log
const request = globalThis.fetch
try {
  let pin
  console.log = (label, value) => {
    if (label === 'Kod lokalny Dziennika:') pin = value
  }
  globalThis.fetch = async (url) => {
    const target = new URL(url)
    assert.equal(target.hostname, 'graph.facebook.com')
    return Response.json(
      target.pathname.endsWith('/me')
        ? { id: '123', name: 'Ala', email: 'ala@example.org' }
        : { access_token: 'token', token_type: 'bearer' },
    )
  }
  const p = await browser.newPage()
  p.setDefaultTimeout(5000)
  await p.route(origin + '/auth/facebook', async (route) => {
    const res = await route.fetch({ maxRedirects: 0 })
    const params = new URL(res.headers().location).searchParams
    const callback = new URL(params.get('redirect_uri'))
    assert.equal(callback.origin, origin)
    callback.searchParams.set('state', params.get('state'))
    callback.searchParams.set('code', 'test')
    return route.fulfill({ status: 302, headers: { location: callback.href } })
  })
  await p.goto(origin)
  await p.locator('[data-action=login]').first().click()
  assert.equal(await p.locator('.identity-provider').count(), 2)
  await p.click('a[href="/auth/facebook"]')
  await p.waitForSelector('[name=pin]')
  await p.fill('[name=pin]', pin)
  await p.click('form button')
  await p.waitForSelector('[data-action=logout]')
  await p.getByText('Ala', { exact: true }).first().click()
  await p.getByText('Ustawienia konta', { exact: true }).click()
  await p.click('[data-action=setPassword]')
  await p.fill('[name=password]', 'test-password')
  await p.click('form[data-form=setPassword] button')
  await p.waitForSelector('[data-action=erase]', { state: 'attached' })
  log('OK: Facebook, kod jednorazowy i ustawienie hasła')
} finally {
  console.log = log
  globalThis.fetch = request
  await browser.close()
  server.close()
}
