import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
const origin = process.env.TEST_ORIGIN || 'http://localhost:3000'
const browser = await chromium.launch({ executablePath: process.env.CHROME })
const errors = []
async function create(name, width) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  page.setDefaultTimeout(6000)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  await page.goto(origin)
  await page.click('[data-action=register]')
  await fill(page, {
    name,
    email: randomUUID() + '@example.org',
    password: 'test-password',
  })
  await page.waitForSelector('[data-action=edit]')
  return page
}
async function fill(page, values) {
  for (const [key, value] of Object.entries(values))
    await page.fill('dialog [name=' + key + ']', value)
  await page.click('dialog form button')
  await page.waitForSelector('dialog', { state: 'hidden' })
}
async function layout(page) {
  const width = await page.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  )
  assert.ok(width <= 1, 'Overflow ' + page.url() + ' ' + width)
}
try {
  const anna = await create('Anna', 1280)
  const jan = await create('Jan', 380)
  await layout(jan)
  await anna.click('a[href="#schools"]')
  await anna.click('[data-action=school]')
  await fill(anna, {
    name: 'Szkoła ' + randomUUID(),
    city: 'Łódź',
    address: 'Leśna 1',
  })
  await anna.click('[data-action=class]')
  await fill(anna, { name: 'VIII B', start: '1989', end: '1997' })
  await anna.click('[data-action=teacher]')
  await fill(anna, { name: 'Ewa', subject: 'Fizyka' })
  await anna.waitForSelector('a[href^="#staff/"]')
  const group = anna.url()
  await jan.goto(group)
  await jan.click('[data-form=join] button')
  await jan.waitForSelector('[role=alert]:visible')
  await anna.reload()
  await anna.locator('[data-form=decide] button').first().click()
  await anna.getByRole('heading', { name: /Jan/ }).waitFor()
  await jan.reload()
  await jan.waitForSelector('[data-action=event]')
  await layout(jan)
  await anna.click('[data-action=group]')
  await anna.setInputFiles('dialog [name=file]', 'public/class.jpg')
  await fill(anna, { title: 'Pamiątka', year: '1997' })
  await anna.click('a.preview')
  await anna.click('#picture')
  await anna.selectOption('[name=target]', { label: 'Jan' })
  await anna.click('[data-form=tag] button')
  await anna
    .getByText('czeka na potwierdzenie', { exact: false })
    .first()
    .waitFor()
  await jan.goto(anna.url())
  await jan.getByRole('button', { name: 'Potwierdź', exact: true }).click()
  await jan.locator('.pin').waitFor()
  await jan.goto(group)
  await jan.click('a[href^="#chat/"]')
  await jan.fill('[name=body]', 'Spotkajmy się!')
  await jan.click('[data-form=send] button')
  await jan.waitForSelector('.mine')
  await jan.goto(group)
  await jan.click('[data-action=event]')
  await fill(jan, { title: 'Zjazd', place: 'Rynek', date: '2099-06-22T18:00' })
  await jan.waitForSelector('[data-form=vote]')
  await layout(jan)
  assert.deepEqual(errors, [])
  console.log(
    'OK: rejestracja, klasa, moderacja, zdjęcie, pinezka, czat, zjazd, układ mobilny',
  )
} catch (error) {
  console.error(errors)
  for (const ctx of browser.contexts())
    for (const p of ctx.pages())
      console.error(
        p.url(),
        await p.locator('[role=status],[role=alert]').allTextContents(),
      )
  throw error
} finally {
  await browser.close()
}
