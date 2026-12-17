import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

const origin = process.env.TEST_ORIGIN || 'http://localhost:3000'
const browser = await chromium.launch({ executablePath: process.env.CHROME })
const errors = []

async function submit(page, fields) {
  const form = page.locator('dialog form')
  for (const [name, value] of Object.entries(fields))
    await form.locator('[name=' + name + ']').fill(value)
  await form.locator('button').click()
  await page.waitForSelector('dialog', { state: 'hidden' })
}
async function account(name, width = 1280) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  page.on('pageerror', (error) => errors.push(error.message))
  page.setDefaultTimeout(5000)
  await page.goto(origin)
  await page.click('[data-action=register]')
  await submit(page, {
    name,
    email: randomUUID() + '@example.org',
    password: 'test-password',
  })
  await page.waitForSelector('[data-action=edit]')
  return page
}
async function fits(page) {
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  )
}

try {
  const page = await account('Anna Żak', 360)
  await page.click('[data-action=edit]')
  await submit(page, { former: 'Malinowska', nickname: 'Sówka' })
  await page.locator('main h2').filter({ hasText: 'Sówka' }).waitFor()
  const profile = page.url()
  const lookup = origin + '/#people/sowka%20malinowska'
  await page.goto(lookup)
  await page.locator('main .card').filter({ hasText: 'Sówka' }).click()
  await page.waitForURL(profile)
  await page.click('[data-action=edit]')
  await page.selectOption('dialog [name=searchable]', 'no')
  await submit(page, {})
  await page.goto(lookup)
  await page.getByText('Brak wyników.', { exact: true }).waitFor()
  assert.equal(
    await page.locator('main .card').filter({ hasText: 'Sówka' }).count(),
    0,
  )
  await page.click('a[href="#schools"]')
  await page.click('[data-action=school]')
  await submit(page, {
    name: 'Liceum ' + randomUUID(),
    city: 'Łódź',
    address: 'Leśna 3',
  })
  await page.waitForSelector('[data-action=class]')
  const school = page.url()
  for (const [name, end] of [
    ['B', '1999'],
    ['B', '1998'],
    ['A', '1998'],
  ]) {
    await page.click('[data-action=class]')
    if (name === 'A')
      assert.equal(await page.inputValue('dialog [name=end]'), end)
    await page.selectOption('dialog [name=mode]', 'open')
    await submit(page, { name, start: String(Number(end) - 4), end })
    await page.waitForSelector('.register')
    await page.goto(school)
    await page.selectOption('#school-year', end)
  }
  const visible = page.locator('.cohort:visible h3')
  assert.deepEqual(await visible.allTextContents(), [
    'Rocznik 1998',
    'Klasa A · 1994–1998',
    'Klasa B · 1994–1998',
  ])
  await page.selectOption('#school-year', '')
  assert.equal(await page.locator('.cohort:visible').count(), 2)
  await fits(page)
  await page.locator('[data-year="1998"] a').first().click()
  await page.waitForSelector('.register')
  const group = page.url()
  for (const [name, role] of [
    ['Zenon Adamski', 'Uczeń'],
    ['Ewa Lis', 'Nauczyciel'],
    ['Marek Kot', 'Gość'],
  ]) {
    const other = await account(name)
    await other.goto(group)
    await other.waitForSelector('[data-form=join]')
    assert.equal(await other.locator('.register').count(), 0)
    await other.selectOption('[data-form=join] [name=role]', role)
    await other.click('[data-form=join] button')
    await other.waitForSelector('.register')
    await other.close()
  }
  await page.reload()
  await page.waitForSelector('.register')
  assert.deepEqual(await page.locator('.register h4').allTextContents(), [
    'Zenon Adamski',
    'Anna Żak',
    'Ewa Lis',
    'Marek Kot',
  ])
  assert.deepEqual(await page.locator('.register h3').allTextContents(), [
    'Uczniowie i absolwenci (2)',
    'Nauczyciele w klasie (1)',
    'Goście (1)',
  ])
  await page.locator('.register').getByText('Dawniej Malinowska').waitFor()
  await fits(page)
  assert.deepEqual(errors, [])
  console.log('Roczniki i dziennik klasy OK')
} finally {
  await browser.close()
}
