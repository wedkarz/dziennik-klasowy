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

async function publish(page, body, title) {
  await page
    .getByText(title ? 'Rozpocznij dyskusję' : 'Dodaj komentarz', {
      exact: true,
    })
    .click()
  const form = page.locator('[data-form=post]')
  if (title) await form.getByLabel('Temat', { exact: true }).fill(title)
  await form.locator('[name=body]:visible').fill(body)
  await form.getByRole('button', { name: 'Opublikuj' }).click()
  await page.getByText(body, { exact: true }).waitFor()
}

try {
  const author = await account('Anna Żak')
  const reader = await account('Jan Kot', 360)
  await author.click('a[href="#schools"]')
  await author.click('[data-action=school]')
  await submit(author, {
    name: 'Liceum ' + randomUUID(),
    city: 'Łódź',
    address: 'Leśna 3',
  })
  await author.click('[data-action=class]')
  await author.selectOption('dialog [name=mode]', 'open')
  await submit(author, { name: 'B', start: '1994', end: '1998' })
  await author.waitForSelector('.register')
  const classroom = author.url()
  await reader.goto(classroom)
  await reader.click('[data-form=join] button')
  await reader.waitForSelector('.register')
  const profile = new URL(
    await reader
      .locator('.register a')
      .filter({ hasText: 'Anna Żak' })
      .getAttribute('href'),
    origin,
  ).href
  await publish(author, 'Kiedy się spotykamy?', 'Zjazd klasy')
  await author.waitForURL('**/#topic/*')
  const topic = author.url()
  await reader.reload()
  await reader.getByText('Zjazd klasy', { exact: true }).click()
  const follow = reader.getByRole('button', { name: 'Obserwuj wątek' })
  const mute = reader.getByRole('button', { name: 'Wycisz wątek' })
  await follow.click()
  await mute.waitFor()
  await fits(reader)
  await publish(author, 'Może piątek?')
  const notifications = reader.locator(
    'a.entry[href="' + new URL(topic).hash + '"]',
  )
  await reader.goto(origin + '/#home')
  await notifications.filter({ hasText: 'Nowy komentarz' }).waitFor()
  assert.equal(await notifications.filter({ hasText: '●' }).count(), 2)
  await reader
    .getByRole('button', { name: 'Oznacz jako przeczytane', exact: true })
    .first()
    .click()
  await notifications
    .filter({ hasText: 'Nowy komentarz' })
    .filter({ hasNotText: '●' })
    .waitFor()
  assert.equal(await notifications.filter({ hasText: '●' }).count(), 1)
  await fits(reader)
  await notifications.first().click()
  await mute.click()
  await follow.waitFor()
  await publish(author, 'Albo sobota?')
  await reader.goto(origin + '/#home')
  await notifications.first().waitFor()
  assert.equal(await notifications.count(), 2)
  await reader.goto(profile)
  const greeting = 'Pamiętasz wycieczkę?'
  await publish(reader, greeting)
  await author.goto(origin + '/#home')
  await author
    .locator('a.entry[href="' + new URL(profile).hash + '"]')
    .filter({ hasText: 'Nowy komentarz' })
    .click()
  const comment = author.locator('article.entry').filter({ hasText: greeting })
  author.once('dialog', (dialog) => dialog.accept())
  await comment.getByRole('button', { name: 'Usuń', exact: true }).click()
  await comment.waitFor({ state: 'detached' })
  await reader.reload()
  await reader.getByText('Dodaj komentarz', { exact: true }).waitFor()
  assert.equal(await reader.getByText(greeting, { exact: true }).count(), 0)
  await reader.goto(classroom)
  await publish(reader, 'Czy ktoś ma zdjęcia?', 'Album klasy')
  await reader.waitForURL('**/#topic/*')
  const readerTopic = reader.url()
  await reader.goto(profile)
  await reader.getByRole('button', { name: 'Zablokuj', exact: true }).click()
  await reader.waitForURL('**/#friends')
  for (const [page, url, content] of [
    [reader, topic, 'Kiedy się spotykamy?'],
    [author, readerTopic, 'Czy ktoś ma zdjęcia?'],
  ]) {
    await page.goto(url)
    await page.getByText('Nie znaleziono strony.', { exact: true }).waitFor()
    assert.equal(
      await page.locator('[data-form=watchTopic], [data-form=post]').count(),
      0,
    )
    assert.equal(await page.getByText(content, { exact: true }).count(), 0)
    await page.goto(classroom)
    await page.waitForSelector('.register')
    assert.equal(
      await page.locator('a[href="' + new URL(url).hash + '"]').count(),
      0,
    )
  }
  assert.deepEqual(errors, [])
  console.log('Forum, powiadomienia i komentarze na profilu OK')
} finally {
  await browser.close()
}
