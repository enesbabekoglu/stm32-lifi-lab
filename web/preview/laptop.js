import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { rendererFor } from '../src/scene/render.js'
import { workMat, contact } from '../src/scene/bench.js'
import { createLaptop, messageLines } from '../src/models/laptop/index.js'

const canvas = document.querySelector('canvas'),
  nav = document.querySelector('nav'),
  select = nav.querySelector('select')
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(24, 1, 9, 6000)
scene.background = new T.Color(0x393d4a)
const renderer = await rendererFor(canvas, scene, camera)
renderer.shadowExtent(75)
scene.add(await workMat(renderer.anisotropy))
const orbit = new OrbitControls(camera, canvas)
orbit.minDistance = 30
orbit.maxDistance = 1650
orbit.maxPolarAngle = Math.PI * 0.497
const tx = createLaptop({ side: 'tx', seed: 21 }),
  rx = createLaptop({ side: 'rx', seed: 86 })
for (const laptop of [tx, rx]) {
  const x = laptop === tx ? -173 : 173
  laptop.group.position.set(x, -8.5, 66)
  const shadow = contact()
  shadow.scale.set(3.51, 3.72, 1)
  shadow.position.set(x, -8.47, 66)
  laptop.shadow = shadow
  scene.add(shadow, laptop.group)
  laptop.update()
}

const views = {
  pair: ['İki bilgisayar', [0, 81, 37], [-216, 352, 824]],
  angle: ['Çapraz', [-173, 74, 39], [-359, 221, 546]],
  front: ['Ön', [-173, 76, 43], [0, 183, 547]],
  keyboard: ['Klavye', [-173, 5, 39], [0, 310, 67]],
  left: ['Sol portlar', [-329.5, -0.95, 9], [-102, 24, 25]],
  right: ['Sağ portlar', [329.5, -0.95, 19], [106, 25, 29]],
  tx: ['Verici ekranı', [-173, 109.35, -77.2], [0, 131, 360]],
  rx: ['Alıcı ekranı', [173, 109.35, -77.2], [0, 131, 360]],
}
let view = 'pair',
  step = 'desktop',
  pending,
  shadows = true
function draw() {
  if (pending) cancelAnimationFrame(pending)
  pending = undefined
  renderer.draw(null, shadows)
  shadows = false
}
function invalidate() {
  if (!pending) pending = requestAnimationFrame(draw)
}
orbit.addEventListener('change', invalidate)
function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.resize(innerWidth, innerHeight)
  look(view)
}
function look(name) {
  view = name
  select.value = view
  const [, target, offset] = views[view]
  orbit.target.fromArray(target)
  const solo = view === 'angle' || view === 'front'
  if (rx.group.visible === solo) {
    rx.group.visible = rx.shadow.visible = !solo
    shadows = true
  }
  const scale = Math.tan((16 * Math.PI) / 180) / Math.tan((camera.fov * Math.PI) / 360)
  camera.position
    .fromArray(offset)
    .multiplyScalar(scale * Math.max(1, 1.6 / camera.aspect))
    .add(orbit.target)
  orbit.update()
  invalidate()
}
const steps = {
  off: 'Kapalı',
  boot: 'Açılış',
  desktop: 'Masaüstü',
  usb: 'USB',
  files: 'Dosyalar',
  drag: 'Sürükle',
  copy: 'Kopyala',
  disconnect: 'Ayrıldı',
  reconnect: 'Bağlandı',
  device: 'COM',
  typing: 'Yaz',
  sent: 'Gönder',
}
const msg = 'Merhaba Li-Fi dunyasi'
function show(name, t = 0.68) {
  step = name
  for (const button of nav.querySelectorAll('button'))
    button.setAttribute('aria-pressed', button.dataset.step === name)
  for (const [side, laptop] of [
    ['tx', tx],
    ['rx', rx],
  ]) {
    const files = { downloads: true, drive: true }
    const { shown, keyDown } = laptop.typingAt(msg, 0, 7, t * 3.2)
    const state = {
      off: { power: 'off' },
      boot: { power: 'booting', phase: t },
      desktop: { pointer: { x: 875, y: 745 } },
      usb: { usb: 'connect' },
      files,
      drag: { ...files, drag: t },
      copy: { ...files, copy: t },
      disconnect: { downloads: true, usb: 'disconnect' },
      reconnect: { ...files, usb: 'reconnect' },
      device: { device: true },
      typing: { terminal: { input: side === 'tx' ? shown : '', caret: Math.floor(t * 8) % 2 === 0 } },
      sent: { terminal: { lines: messageLines(side, msg) } },
    }[step]
    laptop.screen.setState(state)
    laptop.setPressedKeys(side === 'tx' && step === 'typing' && keyDown ? [keyDown] : [])
  }
  invalidate()
}
let animation
function play(name) {
  cancelAnimationFrame(animation)
  const duration = { boot: 1800, drag: 1750, copy: 2000, typing: 3200 }[name]
  if (!duration) return show(name)
  const start = performance.now()
  function tick(now) {
    const t = Math.min(1, (now - start) / duration)
    show(name, t)
    if (t < 1) animation = requestAnimationFrame(tick)
  }
  animation = requestAnimationFrame(tick)
}
for (const [name, [label]] of Object.entries(views)) select.add(new Option(label, name))
select.onchange = () => look(select.value)
for (const [name, label] of Object.entries(steps)) {
  const button = document.createElement('button')
  button.dataset.step = name
  button.textContent = label
  button.onclick = () => play(name)
  nav.append(button)
}
window.addEventListener('resize', resize)
window.addEventListener('keydown', (e) => {
  if (e.key === 'h') nav.style.display = nav.style.display === 'none' ? '' : 'none'
})
const query = new URLSearchParams(location.search)
if (query.has('clean')) nav.style.display = 'none'
resize()
look(query.get('view') || 'pair')
show(query.get('step') || 'desktop')
draw()
window.preview = {
  T,
  tx,
  rx,
  steps,
  views,
  shot(name, state, t) {
    cancelAnimationFrame(animation)
    look(name)
    show(state, t)
    draw()
  },
}
