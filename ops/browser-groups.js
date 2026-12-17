import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

const origin = process.env.TEST_ORIGIN || 'http://localhost:3000'
const browser = await chromium.launch({ executablePath: process.env.CHROME })
const errors = []

async function api(page, action, data) {
  const response = await page.request.post(origin + '/api/' + action, { data })
  assert.ok(response.ok(), action + ' ' + response.status())
  return response.json()
}
async function account(name, width) {
  const page = await browser.newPage({ viewport: { width, height: 800 } })
  page.setDefaultTimeout(6000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (!r.ok() && r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  await api(page, 'register', {
    name,
    email: randomUUID() + '@example.org',
    password: 'test-password',
  })
  return page
}

try {
  const anna = await account('Anna', 380)
  const jan = await account('Jan', 1120)
  const { id: school } = await api(anna, 'school', {
    name: 'Szkoła ' + randomUUID(),
    city: 'Toruń',
    address: 'Rynek 2',
  })
  await api(anna, 'class', { school, name: 'II B', start: 1986, end: 1990 })
  const schoolPage = origin + '/#school/' + school
  await anna.goto(schoolPage)
  await anna.getByText('Załóż grupę', { exact: true }).click()
  const create = anna.locator('[data-form=createGroup]')
  await create.locator('[name=name]').fill('Kółko teatralne')
  await create.locator('[name=description]').fill('Próby w auli')
  await create.locator('[name=start]').fill('1989')
  await create.locator('button').click()
  await create.getByText(/Podaj oba lata/).waitFor()
  await create.locator('[name=end]').fill('1990')
  await create.locator('button').click()
  await anna.getByText('Próby w auli').waitFor()
  await anna.getByText('Rozpocznij dyskusję').click()
  const post = anna.locator('[data-form=post]')
  await post.locator('[name=title]').fill('Przedstawienie')
  await post.locator('[name=body]').fill('Kto grał Hamleta?')
  await post.locator('button').click()
  await anna.getByText('← Forum').click()
  await anna.locator('main [href^="#topic/"]').waitFor()
  await jan.goto(anna.url())
  await jan.getByText('Grupa jest niedostępna.').waitFor()
  await api(jan, 'alumni', { school })
  await jan.click('header a[href="#groups"]')
  await jan.getByText('Kółko teatralne', { exact: true }).click()
  await jan.click('[data-form=joinGroup] button')
  await jan.getByText('Prośba czeka na decyzję.').waitFor()
  assert.equal(
    await jan.locator('main [data-form=post],.group-list').count(),
    0,
  )
  await anna.reload()
  await anna.getByRole('button', { name: 'Przyjmij', exact: true }).click()
  await anna
    .locator('[data-form=decideGroup]')
    .first()
    .waitFor({ state: 'detached' })
  await anna.getByText('Osoby w grupie', { exact: true }).click()
  await anna.locator('[data-form=transferGroup] button').waitFor()
  assert.ok(
    await anna.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  )
  await jan.reload()
  await jan.getByText('Przedstawienie', { exact: true }).click()
  await jan.getByText('Dodaj komentarz').click()
  await jan.fill('[data-form=post] textarea', 'Ja!')
  await jan.click('[data-form=post] button')
  await jan.getByText('Ja!', { exact: true }).waitFor()
  await jan.getByText('← Forum').click()
  await jan.getByText('Próby w auli').waitFor()
  anna.once('dialog', (d) => d.accept())
  await anna.click('[data-form=transferGroup] button')
  await anna
    .locator('[data-form=leaveGroup] button')
    .waitFor({ state: 'attached' })
  const { uid } = await api(anna, 'state', { page: 'groups' })
  await api(jan, 'relate', { target: uid, op: 'block' })
  await jan.reload()
  await jan.getByText('Osoby w grupie', { exact: true }).click()
  const hidden = jan
    .locator('li.group-row')
    .filter({ hasText: 'Ukryty profil' })
  await hidden.waitFor()
  assert.equal(await hidden.locator('a,[data-form=transferGroup]').count(), 0)
  jan.on('dialog', (d) => d.accept())
  await jan.click('[data-form=excludeGroup] button')
  await jan.locator('[data-form=excludeGroup]').waitFor({ state: 'detached' })
  await jan.getByText('Osoby w grupie', { exact: true }).click()
  await jan.getByRole('button', { name: 'Usuń grupę' }).click()
  await jan.waitForURL(schoolPage)
  await jan.locator('[data-form=createGroup]').waitFor({ state: 'attached' })
  assert.equal(await jan.locator('a[href^="#group/"]').count(), 0)
  assert.deepEqual(errors, [])
  console.log('OK: grupy szkolne, wnioski, forum i zarządzanie na telefonie')
} catch (error) {
  console.error(errors)
  throw error
} finally {
  await browser.close()
}
