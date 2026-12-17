import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
)
try {
  const p = await browser.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(2500)
  const url = new URL('./', import.meta.url).href
  await p.goto(url + 'index.html')
  for (const [hash, num] of [
    ['', 10],
    ['#old', 7],
    ['#picks', 3],
  ]) {
    await p.goto(url + 'index.html' + hash)
    await p.waitForFunction(
      (n) => document.querySelectorAll('article').length === n,
      num,
    )
  }
  await p.click('button[data-id="1"]')
  await p.click('a[href="#all"]')
  await p.click('button[data-id="11"]')
  await p.click('header a.dark')
  await p.waitForSelector('iframe[src="school.html?d=11"]')
  console.log(p.url())
  for (let d = 11; d <= 21; d++) {
    await p.goto(url + 'school.html?d=' + d)
    for (const width of [360, 390, 768, 920, 1024, 1280, 1440]) {
      await p.setViewportSize({ width, height: 844 })
      const m = await p.evaluate(() => [
        document.body.scrollWidth,
        [...document.images].filter((el) => !el.naturalWidth).length,
      ])
      assert.ok(
        m[0] <= width && !m[1],
        'Layout or image failure ' + d + ' at ' + width,
      )
    }
    for (const v of ['1994', '1995', '1996', '1997'])
      if (d === 21) await p.click('[data-a="year:' + v + '"]')
      else
        await p.locator('main select[data-side=year]').first().selectOption(v)
    for (const action of [
      'timeline',
      'photos',
      'classes',
      'staff',
      'groups',
      'chat',
    ]) {
      await p.click('nav [data-a="' + action + '"]')
      if (
        d === 21 &&
        ['classes', 'staff', 'timeline', 'groups', 'chat', 'photos'].includes(
          action,
        )
      ) {
        if (action !== 'timeline')
          await p.waitForSelector('.binding[data-page=' + action + ']')
      } else await p.click('dialog .close')
    }
  }
  console.log('all views checked')
  await p.goto(url + 'school.html?d=11')
  const click = (a) =>
    p
      .locator('[data-a="' + a + '"]:visible')
      .last()
      .click()
  const modal = async (text) => {
    await p
      .locator('dialog')
      .getByText(text, { exact: false })
      .first()
      .waitFor()
  }
  await click('classes')
  await p.selectOption('dialog select', '1')
  await click('newPerson')
  await p.fill('dialog input', 'Alicja Nowa')
  await p.click('dialog form button')
  await modal('Alicja Nowa')
  await click('close')
  await click('staff')
  await modal('wych. IV B')
  await click('close')
  await click('add')
  await p.setInputFiles('input[type=file]', 'concepts/assets/library.jpg')
  await p.fill('[name=name]', 'Test albumu')
  await p.fill('[name=desc]', 'Test opisu')
  await p.click('dialog form button')
  await modal('Test albumu')
  await click('close')
  await click('groups')
  await click('newGroup')
  await p.fill('[name=name]', 'Teatr')
  await p.click('dialog form button')
  await modal('Teatr')
  await click('room:g4')
  await p.fill('dialog form input', 'Tylko teatr')
  await p.click('dialog form button')
  await modal('Tylko teatr')
  await click('close')
  await click('room:g0')
  if (await p.locator('dialog').getByText('Tylko teatr').count())
    throw Error('wrong thread')
  await click('members:0')
  await click('person:1')
  await click('room:u1')
  await p.fill('dialog form input', 'Priv')
  await p.click('dialog form button')
  await modal('Priv')
  await click('close')
  await click('year:1994')
  if (await p.getByText('Radiowęzeł').count()) throw Error('wrong year')
  await p.goto(url + 'school.html?d=21')
  await p.setViewportSize({ width: 390, height: 844 })
  await click('reverse:0')
  await p.waitForSelector('.backprint')
  await click('turn')
  await p.waitForSelector('.negative img')
  await click('timeline')
  await p.waitForSelector('.chronicle')
  await click('leaf:1')
  await p.locator('.roll .register-lines button').first().click()
  await modal('Anna Kowalska')
  await click('close')
  await p.selectOption('.roll select', '1994')
  assert.equal(await p.locator('.hand').textContent(), 'I B')
  await click('leaf:0')
  await p.locator('.lesson').first().getByText('Pierwszy rajd').waitFor()
  console.log('interactions passed')
  await p.goto(url + 'school.html?d=21#classes')
  for (const page of ['classes', 'staff', 'plan', 'groups', 'chat', 'photos']) {
    await p.goto(url + 'school.html?d=21#' + page)
    await p.waitForSelector('.binding[data-page=' + page + ']')
    for (const width of [360, 390, 768, 951, 1280]) {
      await p.setViewportSize({ width, height: 850 })
      const overflow = await p.evaluate(
        () => document.body.scrollWidth - innerWidth,
      )
      assert.ok(overflow <= 0, page + ' overflow ' + width + ' ' + overflow)
    }
  }
  const go = async (page) => {
    await click(page)
    await p.waitForSelector('.binding[data-page=' + page + ']')
  }
  await go('classes')
  const date = async (value) => {
    await p.fill('[data-date]', value)
    await p.locator('[data-date]').dispatchEvent('change')
  }
  const onList = async (name) =>
    (await p.locator('.register-lines').innerText()).includes(name)
  await p.selectOption('.book-page select', '1995')
  await date('1996-01-31')
  assert.equal(await onList('Julia'), false)
  await click('class:1')
  assert.equal(await onList('Julia'), true)
  await date('1996-02-01')
  assert.equal(await onList('Julia'), false)
  await click('class:0')
  assert.equal(await onList('Julia'), true)
  await p.selectOption('.book-page select', '1994')
  assert.ok(await onList('Tomek'))
  await p.selectOption('.book-page select', '1995')
  assert.ok(!(await onList('Tomek')))
  await click('class:2')
  assert.ok(await onList('Tomek'))
  const save = () => p.click('dialog form .primary')
  await click('enroll:0')
  await save()
  await modal('uczeń jest już')
  await p.check('input[name=replace]')
  await save()
  assert.ok(await onList('Anna'))
  await date('1995-09-30')
  assert.ok(!(await onList('Anna')))
  await click('class:0')
  assert.ok(await onList('Anna'))
  await date('1995-10-01')
  assert.ok(!(await onList('Anna')))
  await go('plan')
  await click('lesson:0')

  await p.fill('input[name=subject]', 'Astronomia')
  await save()
  await click('half:2')
  assert.ok(!(await p.locator('.week').innerText()).includes('Astronomia'))
  await click('half:1')
  await p.reload()
  await p.waitForSelector('.week')
  assert.ok((await p.locator('.week').innerText()).includes('Astronomia'))
  await click('class:1')
  await click('lesson:0')
  const otherTeacher = await p.inputValue('select[name=teacher]')
  await click('close')
  await click('class:0')
  await click('lesson:0')
  await p.selectOption('select[name=teacher]', otherTeacher)
  await save()
  await modal('prowadzi lekcję')
  await click('close')
  await go('staff')
  await click('createClass')
  await save()
  await go('classes')
  await click('newPerson')
  await p.fill('input[name=name]', 'Paula Zielona')
  await save()
  await p.selectOption('.book-page select', '1998')
  assert.ok(await onList('Paula'))
  console.log('history, memberships, timetable and staff passed')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
