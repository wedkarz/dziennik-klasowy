import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
const run = randomBytes(4).toString('hex')
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
)
const errors = []
const url =
  'http://127.0.0.1:' +
  (process.env.PREVIEW_PORT || 3191) +
  '/school.html?d=21#classes'
const act = (p, key) =>
  p
    .locator('[data-a="' + key + '"]:visible')
    .first()
    .click()
const save = async (p) => {
  await p.click('dialog form button.primary')
  await p.waitForSelector('dialog[open]', { state: 'hidden' })
}
async function account(n) {
  const p = await browser.newPage()
  p.setDefaultTimeout(5000)
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(url)
  await act(p, 'account')
  await act(p, 'signup')
  await p.fill('[name=email]', run + n + '@example.com')
  await p.fill('[name=login]', 'demo' + run + n)
  await p.fill('[name=password]', run + '12345')
  await save(p)
  await p
    .getByText('demo' + run + n, { exact: false })
    .first()
    .waitFor()
  await act(p, 'account')
  await p.click('[data-book=logout] button')
  await p.waitForSelector('dialog[open]', { state: 'hidden' })
  await act(p, 'account')
  await p.fill('[name=email]', (run + n + '@example.com').toUpperCase())
  await p.fill('[name=password]', run + '12345')
  await save(p)
  await p
    .getByText('demo' + run + n, { exact: false })
    .first()
    .waitFor()
  return p
}
async function forged(p, payload) {
  return p.evaluate(
    async (x) =>
      (
        await fetch('/book', {
          method: 'POST',
          headers: {
            Authorization:
              'Bearer ' + sessionStorage.getItem('dk-album-session'),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(x),
        })
      ).status,
    payload,
  )
}
try {
  const [admin, user, third] = await Promise.all([0, 1, 2].map(account))
  await act(admin, 'schools')
  await act(admin, 'createSchool')
  await admin.fill('[name=name]', 'Szkoła ' + run)
  await admin.fill('[name=city]', 'Kraków')
  await save(admin)
  for (const p of [user, third]) {
    await p.reload()
    await act(p, 'schools')
    await p
      .getByText('Szkoła ' + run, { exact: false })
      .last()
      .click()
    await p.waitForFunction(
      () => currentSchool().admin === book.schools.at(-1).admin,
    )
  }
  await act(third, 'createClass')
  await save(third)
  const group = await third.evaluate(() => c)
  for (const p of [admin, user]) {
    await act(p, 'class:' + group)
  }
  await act(admin, 'newPerson')
  await admin.fill('dialog input[name=name]', 'Iga Nowa')
  await save(admin)
  for (const p of [admin, user]) {
    await p.locator('.register-lines').getByText('Iga Nowa').click()
    await p.getByText('To ja', { exact: true }).click()
    await p.fill('[name=note]', 'Z naszej klasy')
    await p.click('dialog form .primary')
    await p.getByText(/Oczekuje/).waitFor()
    await act(p, 'close')
  }
  const key = await admin.evaluate(() => mine()[0].key)
  assert.equal(
    await forged(admin, { op: 'decision', key, group, id: 0, accept: true }),
    400,
  )
  await third.reload()
  await act(third, 'account')
  const decision = third
    .locator('dialog article')
    .filter({ hasText: 'demo' + run + '1' })
  await decision.locator('select').selectOption('yes')
  await decision.locator('.primary').click()
  await third.waitForFunction(() => pending().length === 0)
  await user.reload()
  await act(user, 'account')
  await user.getByText('Iga Nowa · Mój profil').click()
  await user.getByText('Edytuj mój profil').click()
  await user.fill('textarea', 'Moje wspomnienia')
  await user.click('dialog form .primary')
  await user.getByText('Moje wspomnienia').waitFor()
  await act(user, 'close')
  const id = await user.evaluate(() => me())
  assert.equal(
    await forged(admin, { op: 'profile', group, id, name: 'X', bio: 'X' }),
    400,
  )
  await act(user, 'add')
  await user.setInputFiles('[type=file]', 'concepts/assets/library.jpg')
  await user.fill('[name=title]', 'Album ' + run)
  await user.fill('[name=description]', 'Dawna sala')
  await user.click('dialog .primary')
  await user.waitForSelector('.negative img')
  await user.fill('[name=body]', 'Pamiętam!')
  await user.click('[data-book=comment] .primary')
  await user.waitForSelector('.remark')
  await act(user, 'caption')
  await user.fill('[name=description]', 'Dawna sala 4')
  await user.click('[data-book=description] .primary')
  await user.waitForSelector('details')
  await admin.goto(user.url())
  await admin.getByText('Dawna sala 4', { exact: true }).waitFor()
  await admin.waitForSelector('.remark')
  assert.ok(
    await admin.locator('.negative img').evaluate((el) => el.naturalWidth > 0),
  )
  assert.deepEqual(errors, [])
  console.log(
    'School creator, class admin, competing claims, profile ownership and shared photos passed',
  )
} finally {
  await browser.close()
}
