import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
const errors = []
page.on('pageerror', e => { errors.push(e.message); console.error(e) })
page.on('console', m => { if (['error', 'warning'].includes(m.type())) { errors.push(m.text()); console.error(m.text()) } })
const url = process.env.URL || 'http://127.0.0.1:5180/'
page.setDefaultTimeout(10000)
const click = s => page.locator(s).click()
const text = s => page.textContent(s)
const wait = ms => page.waitForTimeout(ms)
const tab = name => click('[data-tab=' + name + ']')
const enter = async line => {
  await page.fill('#message', line)
  await page.press('#message', 'Enter')
}
const until = (selector, match) => page.waitForFunction(([s, m]) => document.querySelector(s)?.textContent.includes(m), [selector, match])
const range = (s, value) => page.locator(s).evaluate((el, value) => {
  el.value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
}, value)
const shot = async name => {
  await wait(300)
  await page.screenshot({ path: '../design/shots/appfix/' + name + '.png' })
  console.log(name)
}
const canvas = (s = '#world') => page.locator(s).screenshot()
async function illumination() {
  await tab('scope')
  await page.selectOption('#time', '2000')
  await click('#compare')
  for (const lux of [0, 400, 1500, 10000]) {
    await range('#ambient', lux)
    assert.equal(await text('[for=ambient]'), lux + ' lx')
    for (const shield of [true, false]) {
      await page.locator('#shield').setChecked(shield)
      const saturated = lux >= 1500 && !shield
      assert.equal((await text('#health')).includes('doyum'), saturated)
      await shot('light-' + lux + (shield ? '-on' : '-off'))
      await click('#test')
      await until('#status', saturated ? 'çözülemedi' : 'doğrulandı')
      if (saturated) assert.match(await text('#check'), /74 µA/)
    }
  }
  await click('#health')
  assert.ok(await page.isVisible('#check'))
  await tab('terminal')
  await page.focus('#rxLog')
  await page.keyboard.press('s')
  assert.match(await text('#rxLog'), /3,280 V .*Doyumda/)
  await range('#ambient', 400)
  await click('#stats')
  assert.match(await text('#rxLog'), /2,266 V .*28,000 µA/)
  await range('#distance', 50)
  await range('#ambient', 600)
  assert.equal(await text('#dimension span'), '50 cm')
  await enter('/tekrar')
  await until('#rxLog', 'CRC hatasi (beklenen')
  await enter('/tekrar')
  await wait(250)
  const errors = +(await text('#bad'))
  assert.ok(errors > 0)
  await click('#shield')
  await enter('/tekrar')
  await wait(750)
  await enter('/tekrar')
  assert.equal(+(await text('#bad')), errors)
}
async function source() {
  await click('#reset')
  await click('#slow')
  await click('#ir')
  await tab('source')
  await until('.processor.tx .executing', 'uart_get')
  for (const side of ['tx','rx']) {
    const select = '.processor.' + side + ' select'
    const options = await page.locator(select + ' option').allTextContents()
    assert.equal(options.length, 10)
    assert.ok(options.includes('manchester_' + side + '.c'))
    await page.selectOption(select, 'common/clock.c')
    assert.match(await text('.processor.' + side + ' .listing'), /clock_init/)
    await click('.processor.' + side + ' button')
  }
  await page.fill('#codeMessage', 'Merhaba Li-Fi')
  await until('.processor.tx output', 'Merhaba Li-Fi')
  await page.press('#codeMessage', 'Enter')
  await until('.processor.tx output', 'frame[7]')
  await click('#pause')
  await until('#pause', 'Sürdür')
  await shot('source-tx')
  const before = await text('#bit')
  const chip = async () => Number((await text('.processor.tx output')).match(/yarım bit (\d+)/)[1])
  const initial = await chip()
  await wait(120)
  assert.equal(await text('#bit'), before)
  await click('#step')
  await wait(120)
  assert.equal(await chip(), initial + 1)
  assert.notEqual(await text('#bit'), before)
  await page.locator('.tx .listing').evaluate(el => el.scrollTop = 0)
  await page.waitForSelector('.processor.tx button:visible')
  await click('#step')
  assert.equal(await page.locator('.tx .listing').evaluate(el => el.scrollTop), 0)
  await click('.processor.tx button')
  assert.ok(await page.locator('.tx .listing').evaluate(el => el.scrollTop > 0))
  for (let i = 0; i < 20 && !(await text('.processor.rx .executing')).includes('rx->payload'); i++) {
    await click('#step')
    await wait(35)
  }
  assert.match(await text('.processor.rx .executing'), /rx->payload/)
  await shot('source-rx')
  for (let n = 0; n < 3 && !await page.isVisible('#bit.bright'); n++) { await click('#step'); await wait(60) }
  const beam = { clip: { x: 550, y: 220, width: 500, height: 180 } }
  const ir = await page.screenshot(beam)
  await click('#ir')
  await wait(160)
  assert.notDeepEqual(await page.screenshot(beam), ir)
  await click('#pause')
  await until('#pause', 'Duraklat')
  await until('.processor.rx output', 'CRC OK')
  await shot('source-print')
  await click('#slow')
  await click('#codeTest')
  await until('#rxLog', 'CRC OK) STM32 Li-Fi')
}
async function upload() {
  await click('#reset')
  await click('#guide')
  await click('#forward')
  await click('#back')
  assert.equal(await text('#forward'), 'Başla')
  await page.keyboard.press('Escape')
  assert.ok(await page.isVisible('footer'))
  await click('#guide')
  await page.evaluate(() => { for (let i = 0; i < 43; i++) document.querySelector('#forward').click() })
  assert.match(await text('aside h2'), /ışık siperi/)
  for (const id of ['connect','tx','rx','terminal','boot','test','help','tools']) {
    await click('#forward')
    assert.equal(await page.getAttribute('aside','data-step'), 'upload-' + id)
    assert.ok((await text('.details')).length > 240)
    await wait(600)
    await shot('upload-' + id)
  }
  assert.equal(await text('#forward'), 'Tamamla')
  await click('#forward')
  assert.equal(await text('#faults'), '')
  assert.ok(await page.isVisible('footer'))
  await click('#docs')
  await click('#docMenu button:last-child')
  assert.equal(await text('dialog h2'), 'Yazılımı yükleme')
  assert.match(await text('dialog .body'), /FAIL.TXT/)
  await shot('upload-document')
  await page.keyboard.press('Escape')
}
async function controls() {
  await click('#reset')
  for (const menu of ['camera','docs']) {
    await click('#' + menu)
    const s = menu === 'camera' ? '#cameras' : '#docMenu'
    assert.ok(await page.isVisible(s))
    await page.keyboard.press('Escape')
    assert.ok(!await page.isVisible(s))
  }
  await click('#camera')
  await click('#cameras button:nth-child(2)')
  assert.equal(await text('#camera span'), 'Verici')
  await wait(800)
  await page.mouse.move(10, 10)
  await wait(180)
  const initial = await canvas()
  for (const b of ['plus','minus']) {
    await click('#' + b)
    await page.mouse.move(10, 10)
    await wait(180)
    assert.notDeepEqual(initial, await canvas())
    await click('#center')
    await page.mouse.move(10, 10)
    await wait(850)
    assert.ok(initial.equals(await canvas()), 'Preset should be restored')
  }
  await click('#collapse')
  assert.ok(!await page.isVisible('#terminal'))
  await click('#collapse')
  assert.ok(await page.isVisible('#terminal'))
  await click('#expand')
  await page.waitForFunction(() => !!document.fullscreenElement)
  assert.ok(await page.isVisible('#terminal'))
  await click('#expand')
  await page.waitForFunction(() => !document.fullscreenElement)
  console.log('camera, zoom, collapse, fullscreen')
  for (const [cmd, match] of [['/yardim','/hiz bit hizini goster'], ['/hiz','10 kbit/s'], ['/tekrar','Once bir mesaj']]) {
    await enter(cmd)
    assert.ok((await text('#txLog > div:last-child')).includes(match))
  }
  await page.locator('#message').pressSequentially('Merhaba Li-Fi')
  await click('#terminal .primary')
  await until('#rxLog', '(13 bayt, CRC OK) Merhaba Li-Fi')
  await enter('/test')
  await until('#rxLog','(27 bayt, CRC OK) STM32 Li-Fi test 0123456789')
  await enter('/tekrar')
  await wait(700)
  await enter('/tekrar')
  await wait(250)
  const count = Number(await text('#count'))
  assert.ok(count >= 4)
  await wait(350)
  assert.equal(Number(await text('#count')), count)
  await enter('/test')
  await until('#count', String(count + 1))
  await page.focus('#rxLog')
  await page.keyboard.press('s')
  assert.match(await text('#rxLog'), /Genlik [1-9]\d+ mV/)
  for (const side of ['tx', 'rx']) {
    await click('[data-clear=' + side + ']')
    assert.equal(await text('#' + side + 'Log'), '')
  }
  await enter('ç'.repeat(35))
  await until('#rxLog','(64 bayt, CRC OK)')
  assert.match(await text('#txLog'), /ilk 64 bayt/)
  console.log('terminal commands, repeat, clear, UTF-8')
  await click('#health')
  for (const [side, ref] of [['tx','D1'],['rx','D1'],['rx','C_mid'],['tx','C1']]) {
    await click('#check .' + side + ' [data-ref="' + ref + '"]')
    await click('#reverse')
    assert.ok(Number(await text('#faults')) > 0)
    if (ref.startsWith('C')) assert.match(await text('#check'), /Ters kutuplama/)
    await tab('terminal')
    await enter('/test')
    await until('#status', 'çözülemedi')
    await click('#reverse')
    assert.equal(await text('#faults'), '')
    await enter('/test')
    await until('#status', 'doğrulandı')
    await click('#health')
  }
  await click('#check .tx [data-ref="W4"]')
  await click('#mount')
  assert.equal(await page.locator('#edit select').count(), 2)
  const target = '#edit select[aria-label="Hedef delik 2"]'
  assert.ok(await page.isDisabled(target + ' option[value="30e"]'))
  await page.selectOption(target, '24a')
  await click('#mount')
  assert.match(await text('#check'), /Eksik bağlantı/)
  await click('#check > button:has-text("Eksik bağlantı")')
  assert.match(await text('aside h2'), /W4/)
  await click('#mount')
  await page.selectOption(target, '25b')
  await click('#mount')
  assert.equal(await text('#faults'), '')
  await page.keyboard.press('Escape')
  assert.ok(!await page.isVisible('aside'))
  await click('#check .tx [data-ref="D1"]')
  await click('#mount')
  await page.selectOption('#edit select','22f')
  await click('#mount')
  assert.match(await text('aside tbody'), /22e/)
  await click('#guide')
  await click('#forward')
  await click('#exit')
  assert.ok(Number(await text('#faults')) > 0)
  await click('#reset')
  assert.equal(await text('#faults'), '')
  console.log('polarities, holes, guide restore')
}
async function scopeControls() {
  await click('#reset')
  await page.fill('#message','/yardim')
  await tab('scope')
  await click('#test')
  await until('#rxLog','STM32 Li-Fi test')
  await wait(600)
  for (let i = 1; i <= 4; i++) {
    const row = '#channels label:nth-child(' + i + ')'
    const marker = '#markers span:nth-child(' + i + ')'
    await click(row + ' input')
    await page.waitForSelector(marker, { state: 'hidden' })
    await click(row + ' input')
    await page.waitForSelector(marker, { state: 'visible' })
    for (const key of ['led','tia','hpf','out','adc','bits','pb4']) {
      await page.selectOption(row + ' select', key)
      assert.ok((await page.getAttribute(marker, 'aria-label')).includes(await text(row + ' .channelName span')))
    }
  }
  await page.selectOption('#channels label:nth-child(3) select', 'hpf')
  for (const s of ['#time','#volts']) {
    const options = await page.locator(s + ' option').evaluateAll(list => list.map(el => el.value))
    const images = new Set()
    for (const v of options) {
      await page.selectOption(s, v)
      await wait(40)
      images.add((await canvas('#plot canvas')).toString('base64'))
    }
    assert.ok(images.size >= 5, s + ' scales')
  }
  assert.ok(await page.isDisabled('#offset'))
  await page.selectOption('#time','100')
  await page.selectOption('#volts','0')
  await wait(80)
  const first = await canvas('#plot canvas')
  await range('#offset', 100)
  assert.notDeepEqual(await canvas('#plot canvas'), first)
  // At frame end the PB4 lane must still contain Manchester pulses.
  assert.ok(await page.locator('#plot canvas').evaluate(canvas => {
    const pixels = canvas.getContext('2d').getImageData(0, 20, canvas.width, 42).data
    let bright = 0
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i+1] > 140 && pixels[i] < 110) bright++
    return bright > canvas.width * 0.8
  }))
  await click('#compare')
  assert.equal(await page.locator('#channels label:visible').count(), 2)
  await click('#compare')
  assert.equal(await page.locator('#channels label:visible').count(), 4)
  assert.equal(await page.inputValue('#channels label:nth-child(2) select'), 'pb4')
  await click('#reset')
  assert.equal(await page.inputValue('#time'), '200')
  assert.equal(await page.inputValue('#offset'), '0')
  assert.equal(await page.inputValue('#channels label:nth-child(2) select'), 'tia')
  console.log('channels, probes, scales, offset, compare, test')
  for (const [width,height] of [[1024,768],[390,844],[1600,1000]]) {
    await page.setViewportSize({width,height})
    for (const id of ['source','scope','check','terminal']) {
      await tab(id)
      await wait(200)
      assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth && document.querySelector('#world').height > 0))
      if (width === 390) await shot('mobile-' + id)
      if (width === 390 && id === 'source') {
        await click('#camera')
        await click('#cameras button:text-is("Direnç bantları")')
        assert.equal(await text('#camera span'), 'Direnç bantları')
        await click('#camera')
        await click('#cameras button:first-child')
      }
    }
  }
}
async function downloads() {
  await click('#docs')
  await click('#docMenu button:has-text("Kaynak kod")')
  const options = await page.locator('#file option').evaluateAll(opts => opts.map(o => o.value))
  for (const path of options) {
    await page.selectOption('#file', path)
    await wait(180)
    const expected = fs.readFileSync('../firmware/' + path)
    assert.equal(await text('dialog code'), expected.toString())
    const [file] = await Promise.all([page.waitForEvent('download'), click('#save')])
    assert.deepEqual(fs.readFileSync(await file.path()), expected)
  }
  await click('#copy')
  await page.waitForFunction(() => /kopyalandı|seçildi/.test(document.querySelector('#downloadStatus').textContent))
  await page.keyboard.press('Escape')
  console.log(options.length + ' source downloads')
}
try {
  await page.goto(url)
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
  for (const fn of [illumination, source, upload, controls, scopeControls, downloads]) {
    if (!process.env.ONLY || process.env.ONLY.includes(fn.name)) await fn()
  }
  assert.deepEqual(errors, [])
} catch (e) {
  await page.screenshot({ path: '/tmp/appfix-error.png' })
  throw e
} finally { await browser.close() }
