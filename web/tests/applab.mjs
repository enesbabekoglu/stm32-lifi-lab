import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
const errors = []
page.on('pageerror', (e) => {
  console.error(e.stack)
  errors.push(e.message)
})
page.on('console', (m) => {
  if (['error', 'warning'].includes(m.type())) {
    console.error(m.text())
    errors.push(m.text())
  }
})
const wait = (ms) => page.waitForTimeout(ms)
const click = (s) => page.locator(s).evaluate((el) => el.click())
const view = (name) => click('#cameras button:text-is("' + name + '")')
const shot = async (name, delay = 850) => {
  await wait(delay)
  await page.screenshot({ path: '../design/shots/applab/' + name + '.png' })
  console.log(name)
}
const range = (id, value) =>
  page.locator('#' + id).evaluate((el, value) => {
    el.value = value
    el.dispatchEvent(new Event('input'))
  }, value)
const enter = async (message) => {
  await page.fill('#message', message)
  await page.press('#message', 'Enter')
}
const screen = (text) => page.waitForFunction((text) => window.painted.some((s) => s.includes(text)), text)
async function inspect(x, y, title, description) {
  await page.mouse.move(x, y)
  await page.waitForSelector('#tooltip:visible')
  assert.match(await page.textContent('#tooltip'), title)
  await page.mouse.click(x, y)
  await page.waitForSelector('#inspect')
  assert.match(await page.textContent('aside'), description)
  await page.mouse.move(5, 5)
}
const power = () => page.evaluate(() => boards().map((board) => board.getObjectByName('LD2 · Işık').visible))

async function bench() {
  assert.deepEqual(await power(), [true, true])
  assert.ok(await page.isChecked('#instruments'))
  await shot('overview')
  await screen('[RX] Li-Fi')
  await screen('[TX] Li-Fi')
  const draws = await page.evaluate(() => painted.length)
  await wait(400)
  assert.equal(await page.evaluate(() => painted.length), draws, 'stable textures while idle')
  const travel = await page.evaluate(() => {
    const key = benchScene.getObjectByName('Dizüstü · TX').getObjectByName('A')
    const rest = key.position.y
    document.querySelector('#message').dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    return rest - key.position.y
  })
  assert.equal(travel, 1)
  await enter('Merhaba Li-Fi')
  await screen('CRC OK) Merhaba Li-Fi')
  await click('#stats')
  await screen('[RX] Genlik')
  await page.fill('#message', 'İstanbul')
  await screen('İstanbul')
  for (const [id, title] of Object.entries({
    tx: 'Verici bilgisayarı',
    rx: 'Alıcı bilgisayarı',
    scope: 'Osiloskop',
    meter: 'Multimetre',
    probes: 'Ölçüm noktaları',
    receiver: 'Alıcı',
    amplifier: 'İşlemsel yükselteç yakından',
    optical: 'Optik eksen',
    pair: 'Deney tahtaları',
    computers: 'Bilgisayarlar',
    'usb-tx': 'Verici USB bağlantısı',
    'usb-rx': 'Alıcı USB bağlantısı',
  })) {
    await view(title)
    await shot(id)
    if (id === 'scope') {
      await inspect(800, 400, /osiloskop/, /Kanal 2 → 7a/)
      await click('#close')
    }
    if (id === 'meter') {
      await inspect(800, 400, /multimetre/, /Kırmızı prob → 11c/)
      await click('#close')
    }
    if (id === 'probes') {
      await inspect(360, 204, /Osiloskop · Kanal 1 → 6g/, /transimpedans yükselteci çıkışı/)
      await shot('probe-info', 350)
      await click('#close')
    }
  }
  await view('Alıcı bilgisayarı')
  await wait(900)
  await inspect(800, 400, /Alıcı dizüstü/, /115200 baud/)
  await click('#usb')
  assert.ok(await page.isDisabled('#stats'))
  assert.deepEqual(await power(), [true, false])
  await click('#close')
  await view('Multimetre')
  await shot('meter-unplugged')
  const lcd = () => page.screenshot({ clip: { x: 685, y: 189, width: 171, height: 63 } })
  const zero = await lcd()
  const select = (ref) => click('#check .rx [data-ref="' + ref + '"]')
  await select('U1')
  await click('#usb')
  assert.deepEqual(await power(), [true, true])
  await click('#close')
  await view('Multimetre')
  await wait(900)
  assert.notDeepEqual(await lcd(), zero)
  await select('R_D2')
  await click('#mount')
  await click('#close')
  await view('Multimetre')
  await shot('meter-open-divider')
  assert.deepEqual(await lcd(), zero)
  await click('#reset')
  await click('#instruments')
  await shot('bench-no-instruments')
  await click('#instruments')
  await range('distance', 50)
  await shot('bench-50cm')
  await range('ambient', 600)
  await click('#shield')
  await enter('/test')
  await enter('/tekrar')
  await screen('CRC hatasi (beklenen')
  await enter('/tekrar')
  await view('Alıcı bilgisayarı')
  await shot('rx-error')
  await view('Osiloskop')
  await shot('scope-unshielded')
}
async function guide() {
  await click('#reset')
  await click('#guide')
  await page.evaluate(() => {
    for (let i = 0; i < 42; i++) document.querySelector('#forward').click()
  })
  await wait(1200)
  await click('#forward')
  assert.deepEqual(await power(), [false, false])
  const plugs = () =>
    page.evaluate(() =>
      benchScene.getObjectsByProperty('name', 'Mikro USB fişi').map((plug) => {
        for (let o = plug; o; o = o.parent) if (!o.visible) throw new Error('Gizli USB bağlantısı')
        return plug.position.x
      }),
    )
  const before = await plugs()
  await shot('upload-plug', 700)
  await screen('USB sürücüsü bağlandı')
  const after = await plugs()
  assert.deepEqual(
    after.map((x, i) => Math.round(x - before[i])),
    [13, -13],
  )
  assert.deepEqual(await power(), [true, true])
  await shot('upload-connect', 1550)
  for (const side of ['tx', 'rx']) {
    await click('#forward')
    assert.equal(await page.getAttribute('aside', 'data-step'), 'upload-' + side)
    await shot('upload-' + side + '-explorer', 810)
    await shot('upload-' + side + '-drag', 1430)
    await screen(side + '.bin kopyalanıyor')
    const led = side === 'tx' ? 0 : 1
    for (const color of [0xff2211, 0x27ff55]) {
      await page.waitForFunction(
        ([i, color]) => {
          const light = boards()[i].getObjectByName('LD1 · Işık')
          return light.material.opacity > 0.7 && light.material.color.getHex() === color
        },
        [led, color],
        { timeout: 2600 },
      )
    }
    await shot('upload-' + side + '-copy', 380)
    await page.evaluate(() => {
      window.painted = []
    })
    await screen('USB sürücüsü ayrıldı')
    await shot('upload-' + side + '-disconnect', 100)
    await screen('USB sürücüsü yeniden bağlandı')
    await shot('upload-' + side + '-reconnect', 300)
  }
  await click('#forward')
  await shot('upload-port')
  await shot('upload-terminal', 1650)
  await click('#forward')
  await shot('upload-boot-tx', 1350)
  await shot('upload-boot-rx', 2700)
  await click('#forward')
  await shot('upload-typing', 1900)
  await screen('CRC OK) Merhaba Li-Fi')
  await shot('upload-test', 1150)
  await click('#forward')
  await shot('upload-help')
  await click('#forward')
  await shot('upload-tools')
  await click('#forward')
  assert.equal(await page.textContent('#faults'), '')
}

try {
  // Observe the actual high-resolution canvas textures without a production debug API.
  await page.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget()
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
      if (detail.isScene) window.benchScene ??= detail
    })
    window.boards = () => benchScene.getObjectsByProperty('name', 'NUCLEO-L011K4')
    window.painted = []
    const paint = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      if (this.canvas.width === 1920) window.painted.push(String(text))
      return paint.call(this, text, ...args)
    }
  })
  await page.goto(process.env.URL || 'http://127.0.0.1:5180/')
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
  if (!process.env.UPLOAD) await bench()
  if (!process.env.BENCH) await guide()
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
