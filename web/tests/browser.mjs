import { chromium } from 'playwright'
import assert from 'node:assert/strict'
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
  async function shot(name, wait = 900) {
    await page.waitForTimeout(wait)
    await page.screenshot({ path: '../design/shots/appfix/' + name + '.png', timeout: 60000 })
    console.log(name)
  }
  async function hover(x, y, pattern, name) {
    await page.mouse.move(x, y)
    await page.waitForTimeout(300)
    assert.match(await page.innerText('#tooltip'), pattern)
    if (name) await shot(name, 100)
    await page.mouse.move(10, 10)
  }
  const presets = ['overview', 'tx', 'rx', 'optical', 'nucleo', 'opamp', 'resistor']
  if (!process.env.SMOKE)
    for (let i = 0; i < presets.length; i++) {
      if (i) await click('#cameras button:nth-child(' + (i + 1) + ')')
      await shot(presets[i])
      if (i === 1) {
        await hover(955, 251, /^Besleme tampon kondansatörü/)
        await hover(640, 208, /^Kırmızı erkek-erkek Dupont .*5 V besleme/, 'hover-power')
        await hover(1049, 312, /akım sınırlama direnci .*47 Ω/, 'hover-resistor')
      }
      if (i === 2) {
        await hover(638, 387, /^MCP6022 çift işlemsel yükselteç/)
        await hover(590, 334, /^Turuncu erkek-erkek Dupont .*transimpedans yükselteci çıkışı/, 'hover-signal')
      }
    }
  await page.fill('#message', 'Merhaba Bursa!')
  await page.press('#message', 'Enter')
  await page.waitForFunction(() =>
    document.querySelector('#rxLog').innerText.includes('CRC OK) Merhaba Bursa!'),
  )
  await click('[data-tab=check]')
  const button = (side, ref) =>
    page
      .locator('#check .' + side + ' [data-ref="' + ref + '"]')
      .evaluate((el) => el.click())
  await button('tx', 'W3')
  assert.match(await page.innerText('aside'), /ön toprak rayı, 4–5. sütun arası/)
  await shot('wire')
  await button('rx', 'R_F')
  await click('#mount')
  assert.match(await page.innerText('#check'), /Geri besleme direnci .*Transimpedans yükselteci doyumda/)
  await shot('check', 1600)
  await click('#mount')
  await button('rx', 'U2')
  assert.match(await page.textContent('aside h2'), /^MCP6022 çift işlemsel yükselteç/)
  await click('[data-tab=terminal]')
  await shot('part')
  await click('#mount')
  assert.equal(await page.textContent('#mount'), 'Tak')
  await click('#mount')
  assert.equal(await page.textContent('#faults'), '')
  await click('#close')
  await button('tx', 'D1')
  await click('#reverse')
  assert.notEqual(await page.textContent('#faults'), '')
  await click('#reset')
  await click('#slow')
  await click('#ir')
  await click('[data-tab=scope]')
  await page.waitForTimeout(1200)
  await click('#test')
  await page.waitForFunction(() => document.querySelector('#status').textContent.startsWith('Bit '))
  await page.waitForTimeout(350)
  await click('#pause')
  await page.waitForFunction(() => document.querySelector('#pause').innerText === 'Sürdür')
  // A Manchester bit boundary can have two consecutive dark half-bits.
  for (let i = 0; i < 2 && !(await page.locator('#bit.bright').count()); i++) {
    const before = await page.textContent('#bit')
    await click('#step')
    await page.waitForFunction((text) => document.querySelector('#bit').textContent !== text, before)
  }
  await page.waitForSelector('#bit.bright')
  await shot('scope', 500)
  assert.match(await page.locator('#markers span').nth(1).getAttribute('aria-label'), /Transimpedans yükselteci çıkışı/)
  await page.locator('#markers span').nth(1).hover()
  await shot('probe', 250)
  await page.mouse.move(10, 10)
  await click('#compare')
  await shot('hpf', 400)
  await click('#reset')
  await click('#guide')
  await page.evaluate(() => {
    for (let i = 0; i < 10; i++) document.querySelector('#forward').click()
  })
  await shot('guide', 1800)
  await page.evaluate(() => {
    for (let i = 10; i < 34; i++) document.querySelector('#forward').click()
  })
  assert.match(await page.innerText('aside h2'), /Turuncu erkek-erkek Dupont .*yüksek geçiren filtre/)
  await shot('guide-wire', 1800)
  await click('#back')
  await click('#exit')
  assert.equal(await page.textContent('#faults'), '')
  for (let i = 1; i <= 9; i++) {
    await click('#docMenu button:nth-child(' + i + ')')
    assert.ok((await page.textContent('dialog .body')).length > 150)
    if (i === 3) {
      assert.equal(await page.locator('.logicDoc table').count(), 2)
      assert.match(await page.textContent('.chain'), /Asenkron seri bağlantı .*115200.*Analog-dijital çevirici .*160 bin örnek/)
      await shot('logic', 200)
    }
    if (i === 7) {
      assert.equal(await page.locator('#paper table:nth-of-type(1) tbody tr').count(), 13)
      assert.equal(await page.locator('#paper table:nth-of-type(2) tbody tr').count(), 30)
      await shot('printable', 200)
    }
    if (i === 8) {
      for (const id of ['tx', 'rx', 'rx_waveforms', 'rx_bode', 'tx_led_current']) {
        await click('[data-sheet=' + id + ']')
        const img = page.locator('#drawing img')
        assert.ok((await img.getAttribute('src')).endsWith('/schematics/' + id + '.svg'))
        await img.evaluate((el) => el.decode())
        assert.ok(await img.isVisible())
        await shot('schematic-' + id, 200)
        if (id === 'rx') {
          await click('.magnify button:last-child')
          await click('.magnify button:last-child')
          const frame = page.locator('#drawing')
          assert.ok(await frame.evaluate((el) => el.scrollWidth >= 2 * el.clientWidth))
          const { x, y } = await frame.boundingBox()
          const before = await frame.evaluate((el) => el.scrollLeft)
          await page.mouse.move(x + 400, y + 400)
          await page.mouse.down()
          await page.mouse.move(x + 520, y + 470, { steps: 6 })
          await page.mouse.up()
          assert.ok(await frame.evaluate((el) => el.scrollLeft) < before)
          await shot('schematic-zoom', 200)
          await click('.magnify button:nth-child(2)')
          assert.ok(await frame.evaluate((el) => el.scrollWidth === el.clientWidth))
        }
      }
      await click('[data-sheet=results]')
      assert.match(await page.textContent('#results'), /ngspice 47/)
      await shot('schematic-results', 200)
    }
    if (i === 5) {
      console.log(await page.locator('#file option').count(), 'sources')
      assert.ok((await page.locator('#file option').count()) >= 12)
      assert.ok((await page.textContent('dialog code')).includes('main(void)'))
      assert.equal(await page.locator('dialog .sources .btn').count(), 2)
    }
    await click('.dialogHead button')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
