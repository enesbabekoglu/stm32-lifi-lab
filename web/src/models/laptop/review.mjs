// cd web && node src/models/laptop/review.mjs
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const width = +(process.env.WIDTH || 1920)
  const page = await browser.newPage({ viewport: { width, height: Math.round(width * 0.625) } })
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
    if (m.type() !== 'debug') console.log(m.type(), m.text().slice(0, 650))
  })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.stack)
  })
  // Other work on the shared dev server must not reload a shot mid-capture.
  await page.routeWebSocket('**/*', () => {})
  await page.goto('http://127.0.0.1:5180/preview/laptop.html?clean')
  await page.waitForFunction(() => !!window.preview, null, { timeout: 45000 })
  console.log(
    await page.evaluate(() => {
      const { tx, rx } = window.preview
      let triangles = 0,
        meshes = 0
      tx.group.traverse((o) => {
        if (o.isMesh) {
          triangles += (o.geometry.index || o.geometry.attributes.position).count / 3
          meshes++
        }
      })
      return {
        triangles,
        meshes,
        port: tx.ports.usbA1.position.toArray(),
        rx: rx.ports.usbAR.direction.toArray(),
      }
    }),
  )
  const steps = await page.evaluate(() => Object.keys(window.preview.steps))
  const shots = [
    ['angle', 'desktop'],
    ['front', 'sent'],
    ['pair', 'drag'],
    ['keyboard', 'typing'],
    ['left', 'desktop'],
    ['right', 'desktop'],
    ...steps.map((step) => ['tx', step]),
    ['rx', 'sent'],
    ['rx', 'drag'],
  ]
  for (const [view, step] of shots) {
    const name = ['tx', 'rx'].includes(view) ? view + '-' + step : view
    if (process.argv.length > 2 && !process.argv.slice(2).includes(name)) continue
    await page.evaluate(
      ([view, step]) =>
        window.preview.shot(view, step, step === 'drag' ? 0.94 : step === 'typing' ? 0.78 : 0.68),
      [view, step],
    )
    await page.screenshot({ path: '../design/shots/laptop/' + name + '.png', timeout: 60000 })
    console.log(name)
  }
  await page.keyboard.press('h')
  await page.selectOption('select', 'pair')
  await page.click('[data-step="typing"]')
  await page.waitForFunction(() => window.preview.tx.screen.state.terminal?.input === 'Merhaba Li-Fi dunyasi')
  await page.click('[data-step="sent"]')
  await page.waitForFunction(
    () =>
      window.preview.rx.screen.state.terminal?.lines?.[0] === '[RX] (21 bayt, CRC OK) Merhaba Li-Fi dunyasi',
  )
  const checks = await page.evaluate(async () => {
    const { tx, rx } = window.preview
    const { banner, messageLines } = await import('/src/models/laptop/index.js')
    const { Group, Box3, Vector3 } = window.preview.T
    const g = tx.group,
      root = new Group()
    root.rotation.y = Math.PI / 2
    root.position.set(5, 12, -4)
    root.add(g)
    g.position.set(0, 0, 0)
    tx.update()
    const { position, direction } = tx.ports.usbA1
    tx.setLid(0)
    tx.update()
    const dims = new Box3().setFromObject(g, true).getSize(new Vector3())
    console.log('Boyut', dims.toArray().join(','))
    const sample = 'Merhaba Li-Fi dunyasi'
    const a = tx.typingAt(sample, 2, 7, 2),
      b = tx.typingAt(sample, 2, 7, 8)
    const key = g.getObjectByName('İ')
    tx.setPressedKeys([])
    const up = key.position.y
    tx.setPressedKeys(['i'])
    const s = tx.screen
    const data = { downloads: true, drive: true, drag: 0.65 }
    s.setState(data)
    const tex = s.material.emissiveMap
    const version = tex.version
    const redundant = s.setState({ drag: 0.65, drive: true, downloads: true })
    const cached = tex.version === version && !redundant
    const pixels = tex.image.toDataURL()
    s.setState({ terminal: { lines: ['test'], input: '..' } })
    s.setState(data)
    const result = {
      keys: Math.abs(up - key.position.y - 1) < 1e-5,
      closed: dims.toArray().every((v, i) => Math.abs(v - [221, 17.1, 313][i]) < 0.01),
      anchors:
        position.distanceTo(new Vector3(-52, 19.55, 152.5)) < 1e-6 &&
        direction.distanceTo(new Vector3(0, 0, 1)) < 1e-6,
      typing: a.shown === 'M' && a.keyDown === 'M' && b.shown === sample && b.keyDown === null,
      cache: cached,
      replay: pixels === tex.image.toDataURL(),
      terminal:
        banner.tx.startsWith('[TX] Li-Fi PB4/D12') &&
        messageLines('tx', sample)[1] ===
          '[TX] 21 karakter -> 30 bayt cerceve, 240 bit, 24.0 ms @ 10 kbit/s (Manchester, IEEE 802.3)' &&
        messageLines('rx', sample)[0] === '[RX] (21 bayt, CRC OK) ' + sample,
    }
    tx.dispose()
    rx.dispose()
    return { ...result, dispose: !g.parent && !rx.group.parent }
  })
  console.log(checks)
  assert.ok(Object.values(checks).every(Boolean))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
