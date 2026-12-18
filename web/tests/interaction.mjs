import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser = await chromium.launch({
  channel: process.env.CHROME || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 })
let errors = []
page.on('console', (m) => {
  if (!['debug', 'info'].includes(m.type())) {
    console.log(m.type(), m.text().slice(0, 600))
    errors.push(m.text())
  }
})
page.on('pageerror', (e) => {
  console.log(e.stack)
  errors.push(e.message)
})
try {
  await page.goto(process.env.URL || 'http://127.0.0.1:5180/')
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
  const click = (s) =>
    page
      .locator(s)
      .first()
      .evaluate((el) => el.click())
  // The TX preset keeps the LED large enough to pick and drag its cathode.
  await click('#cameras button:nth-child(2)')
  await page.waitForTimeout(900)
  await page.mouse.move(1100, 374)
  await page.waitForTimeout(500)
  assert.match(await page.textContent('#tooltip'), /^TSAL6200 kızılötesi LED \(D1\)/)
  await page.mouse.click(1100, 374)
  await page.waitForSelector('#mount', { timeout: 5000 })
  console.log('click', await page.textContent('aside h2'))
  await click('#mount')
  await page.waitForTimeout(1200)

  await page.mouse.move(945, 311)
  await page.mouse.down()
  await page.mouse.move(725, 425, { steps: 4 })
  console.log('drag', await page.textContent('#tooltip'))
  assert.equal(await page.textContent('#tooltip'), '22f · 22e')
  console.log('target', await page.textContent('#tooltip'))
  await page.mouse.up()
  console.log('dropped', await page.textContent('#mount'), await page.textContent('aside tbody'))
  assert.equal(await page.textContent('#mount'), 'Çıkar')
  assert.deepEqual(await page.locator('aside tbody td:nth-child(2)').allTextContents(), ['22f', '22e'])
  assert.notEqual(await page.textContent('#faults'), '')
  await click('#reset')
  await click('#docMenu button:nth-child(7)')
  const rows = await page.locator('#paper table:nth-of-type(-n+2) tbody tr').evaluateAll((rows) =>
    rows.map((row) => [...row.cells].map((cell) => cell.textContent)),
  )
  assert.equal(rows.length, 43)
  await click('.dialogHead button')
  await click('#guide')
  const actual = await page.evaluate(() => Array.from({ length: 43 }, () => {
    document.querySelector('#forward').click()
    return [
      document.querySelector('.asideHead small').textContent,
      document.querySelector('.details p').textContent,
      document.querySelector('.details .note')?.textContent ?? '–',
    ]
  }))
  assert.deepEqual(actual, rows.map(([n, what, where], i) => [
    i < 13 ? 'Verici ' + n + ' / 13' : 'Alıcı ' + n + ' / 30', what, where,
  ]))
  await page.evaluate(() => {
    const steps = document.querySelector('progress').max - 43
    for (let i = 0; i <= steps; i++) document.querySelector('#forward').click()
  })
  assert.equal(await page.textContent('#faults'), '')
  await click('#docMenu button:nth-child(5)')
  for (const s of ['#save', '.sources button:nth-child(1)', '.sources button:nth-child(2)']) {
    const [file] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), click(s)])
    const bytes = fs.readFileSync(await file.path())
    console.log('download', file.suggestedFilename(), bytes.length)
    assert.deepEqual(
      bytes,
      fs.readFileSync('../firmware/' + (s === '#save' ? 'tx/main.c' : 'bin/' + file.suggestedFilename())),
    )
  }
  await click('.dialogHead button')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(700)
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
