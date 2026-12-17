import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
)
const errors = []
const url =
  'http://127.0.0.1:' + (process.env.PREVIEW_PORT || 3190) + '/school.html?d=21'
const text = 'test ' + Date.now()
async function session(i) {
  const p = await browser.newPage()
  p.setDefaultTimeout(4500)
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(url + '&as=' + i + '#chat')
  await p.waitForSelector('.network.up')
  return p
}
const click = (p, key) =>
  p
    .locator('[data-a="' + key + '"]:visible')
    .first()
    .click()
async function send(p, msg) {
  const input = p.locator('.book-page [data-draft]')
  await input.fill(msg)
  await input.press('Enter')
  await p.getByText(msg, { exact: true }).first().waitFor()
}
try {
  const [a, b, c] = await Promise.all([0, 1, 2].map(session))
  await click(a, 'room:u1')
  await send(a, text + ' direct')
  await b
    .locator('[data-count="u0"]')
    .getByText('1')
    .or(b.locator('[data-count="u0"]:text("1")'))
    .first()
    .waitFor()
  await click(b, 'room:u0')
  await b.getByText(text + ' direct').waitFor()
  assert.equal(
    await c.evaluate(() =>
      [...logs.values()].flat().some((m) => m.id === 'dm-0-1'),
    ),
    false,
  )
  await click(b, 'dock:u0')
  await click(b, 'groups')
  await b.waitForSelector('.societies')
  await send(a, text + ' dock')
  await b
    .locator('#dock')
    .getByText(text + ' dock')
    .waitFor()
  await click(b, 'min:u0')
  await click(b, 'room:g0')
  await b.waitForSelector('[data-draft=g0]')
  const popupPromise = b.waitForEvent('popup')
  await click(b, 'popup:g0')
  const popup = await popupPromise
  await popup.waitForSelector('.network.up')
  await click(a, 'room:g0')
  await send(a, text + ' group')
  await popup.getByText(text + ' group').waitFor()
  await b.getByText(text + ' group').waitFor()
  await popup.close()
  await click(c, 'groups')
  await click(c, 'newGroup')
  await c.fill('dialog input[name=name]', text)
  await c.click('dialog form .primary')
  await c.locator('.societies').getByText(text, { exact: true }).waitFor()
  await a.locator('.threads button').filter({ hasText: text }).waitFor()
  await a.locator('.threads button').filter({ hasText: text }).click()
  await send(a, text + ' club')
  await c
    .locator('.societies article')
    .filter({ hasText: text })
    .locator('[data-a^="room:"]')
    .click()
  await c.getByText(text + ' club').waitFor()
  await click(a, 'room:c0')
  await send(a, text + ' class')
  await click(b, 'room:c0')
  await b.getByText(text + ' class').waitFor()
  assert.deepEqual(errors, [])
  console.log('Live chat passed')
} finally {
  await browser.close()
}
