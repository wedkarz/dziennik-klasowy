import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'

const origin = process.env.TEST_ORIGIN || 'http://localhost:3000'
const browser = await chromium.launch({ executablePath: process.env.CHROME })
const errors = []

try {
  const page = await browser.newPage({ viewport: { width: 375, height: 720 } })
  page.setDefaultTimeout(6000)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  async function api(action, data) {
    const response = await page.request.post(origin + '/api/' + action, {
      data,
    })
    assert.ok(response.ok(), action + ' ' + response.status())
    return response.json()
  }
  const { id: target } = await api('register', {
    name: 'Anna',
    email: randomUUID() + '@example.org',
    password: 'test-password',
  })
  const { id: album } = await api('album', {
    name: 'Pamiątki',
    privacy: 'group',
  })
  const data = readFileSync('public/class.jpg').toString('base64')
  async function upload(title, year, collection) {
    const { id } = await api('upload', { data, title, year, album: collection })
    return id
  }
  const first = await upload('Klasa IV', 1996, album)
  await upload('Poza albumem', 1997, null)
  const last = await upload('Klasa VI', 1998, album)
  await api('tag', { id: last, target, x: 0, y: 0 })
  await page.goto(origin + '/#photo/' + last)
  const pin = page.locator('.pin')
  const person = page.locator('.photo-person [data-locate]')
  await pin.click()
  assert.ok(await person.evaluate((e) => e === document.activeElement))
  await page.keyboard.press('Enter')
  assert.ok(await pin.evaluate((e) => e === document.activeElement))
  await page.getByRole('button', { name: 'Ukryj pinezki' }).click()
  assert.ok(await pin.isHidden())
  await person.click()
  assert.ok(await pin.isVisible())
  await page.getByText('Popraw podpis i rok', { exact: true }).click()
  const edit = page.locator('[data-form=editPhoto]')
  await edit.locator('[name=title]').fill('Klasa VII')
  await edit.locator('[name=year]').fill('1999')
  await edit.locator('button').click()
  await page.getByRole('heading', { name: 'Klasa VII · 1999' }).waitFor()
  await pin.waitFor()
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  )
  const nav = page.locator('.photo-nav')
  await nav.getByText('1 z 2').waitFor()
  assert.equal(await nav.locator('a').getAttribute('href'), '#photo/' + first)
  await nav.locator('a').click()
  await page.getByRole('heading', { name: 'Klasa IV · 1996' }).waitFor()
  await nav.getByText('2 z 2').waitFor()
  assert.equal(await nav.locator('a').getAttribute('href'), '#photo/' + last)
  assert.deepEqual(errors, [])
  console.log(
    'OK: pinezki, klawiatura, korekta zdjęcia i nawigacja w albumie na telefonie',
  )
} finally {
  await browser.close()
}
