import { chromium } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

mkdirSync('test-results', { recursive: true })
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  timezoneId: 'America/Argentina/Buenos_Aires',
})
const issues = []
page.on('pageerror', (e) => issues.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') issues.push(m.text())
})
const host = process.env.APP_URL || 'http://127.0.0.1:4190'
await page.route('**/*', (route) => {
  const url = route.request().url()
  if (!url.startsWith(host + '/') && !url.startsWith('data:') && !url.startsWith('blob:')) {
    issues.push('Unexpected network request ' + url)
    return route.abort()
  }
  return route.continue()
})
page.setDefaultTimeout(18000)
const btn = (name, root = page) => root.getByRole('button', { name, exact: typeof name === 'string' })
const click = (name, root) => btn(name, root).click()
const modal = page.getByRole('dialog')
const field = (name) => page.getByRole('textbox', { name, exact: true })
const fill = (name, value) => field(name).fill(value)
async function shot(file) {
  await page.waitForTimeout(420)
  await page.screenshot({ path: 'test-results/' + file + '.png' })
}
const left = () => page.locator('.big').textContent()
try {
  await page.goto(host)
  await btn('Add food').waitFor()
  assert.equal(await left(), '2,000kcal')
  await shot('diary')
  await click('Add to Breakfast')
  await shot('add')
  await click('Create food manually')
  await fill('Food name', 'Apple')
  await fill('Calories', '52')
  await fill('Protein', '0.3')
  await fill('Carbs', '14')
  await fill('Fat', '0.2')
  await fill('Fiber', '2.4')
  await page.getByText('More nutrients & vitamins', { exact: true }).click()
  await fill('Vitamin C', '4.6')
  await click('Continue to log')
  await fill('Amount eaten', '150')
  await click(/Log breakfast/)
  await modal.waitFor({ state: 'hidden' })
  assert.equal(await left(), '1,922kcal')
  await page.reload()
  assert.equal(await left(), '1,922kcal')
  await click('All nutrients & vitamins')
  assert.match(await modal.innerText(), /6.9 \/ 90 mg/)
  await click('Close')
  await click('My foods')
  await click('Edit Apple')
  await fill('Calories', '60')
  await click('Save food')
  await click('Diary')
  assert.equal(await left(), '1,922kcal')
  await click('Next week')
  assert.equal(await left(), '2,000kcal')
  await click('Previous week')
  await click(/Apple.*78 kcal/)
  await fill('Amount eaten', '200')
  await click('Update entry')
  assert.equal(await left(), '1,896kcal')
  await click('Ask AI')
  await fill('Food description', 'How many calories in 2 eggs and 2 slices of toast?')
  await click('Estimate nutrition')
  await click('Review all nutrients')
  assert.equal(await field('Serving size').inputValue(), '144')
  await fill('Food name', 'Eggs on toast')
  await click('Continue to log')
  await click(/Log breakfast|Log lunch|Log dinner|Log snacks/i)
  await page.locator('.logged').getByText('Eggs on toast').waitFor()
  await click('Add to Lunch')
  await click('Scan label')
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 650
    c.height = 620
    const ctx = c.getContext('2d')
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.font = 'bold 34px Arial'
    ctx.fillStyle = 'black'
    ;[
      'Nutrition Facts',
      'Serving size 100 g',
      'Calories 210',
      'Total Fat 8g',
      'Sodium 155mg',
      'Total Carbohydrate 22g',
      'Dietary Fiber 5g',
      'Protein 12g',
    ].forEach((s, i) => ctx.fillText(s, 30, 65 + i * 68))
    return c.toDataURL().split(',')[1]
  })
  await page
    .locator('input[type=file]')
    .last()
    .setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  await click('Read label')
  assert.equal(await field('Calories').inputValue(), '210')
  assert.equal(await field('Protein').inputValue(), '12')
  await fill('Food name', 'Granola')
  await click('Continue to log')
  await click(/Log lunch/)
  if (process.env.DISH_PHOTO) {
    await click('Snap meal')
    await page.locator('input[type=file]').last().setInputFiles(process.env.DISH_PHOTO)
    await click('Estimate nutrition')
    await btn('Review all nutrients').waitFor()
    await shot('recognition')
    if (process.env.EXPECT_MATCH)
      assert.match(await modal.innerText(), new RegExp(process.env.EXPECT_MATCH, 'i'))
    await click('Add an ingredient')
    await page.getByPlaceholder('Search for sides, oils or sauces').fill('olive oil')
    await click('Olive oil')
    await modal.getByRole('textbox', { name: 'Portion' }).last().fill('10')
    await click('Review all nutrients')
    await click('Continue to log')
    await click('Dinner', modal)
    await click(/Log dinner/)
  }
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(2500)
  await shot('logged')
  await click('Goals')
  await fill('Calories', '1850')
  await click('Save goals')
  await click('Progress')
  await click('Log weight')
  await fill('Weight', '72,5')
  await click('Save weight')
  await btn(/72.5 kg/).waitFor()
  await page.reload()
  assert.match(await page.locator('.goal-line').innerText(), /1,850/)
  await click(/Apple.*104 kcal/)
  await click('Delete entry')
  await click('Confirm delete')
  assert.equal(await page.locator('.logged').getByText('Apple').count(), 0)
  for (const width of [320, 360, 390, 430, 768, 840, 1040, 1366]) {
    await page.setViewportSize({ width, height: 844 })
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'Overflow at ' + width,
    )
  }
  assert.deepEqual(issues, [])
  console.log(
    'Passed diary, goals, food library, AI, OCR, optional photo, weight, navigation and viewport checks',
  )
} catch (e) {
  await shot('failure')
  console.log('Console errors', issues, await page.locator('body').innerText())
  throw e
} finally {
  await browser.close()
}
