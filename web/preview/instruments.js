import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { rendererFor } from '../src/scene/render.js'
import { workMat, contact } from '../src/scene/bench.js'
import { createMultimeter, createOscilloscope } from '../src/models/instruments/index.js'
import { box, mat, V } from '../src/models/instruments/parts.js'

const canvas = document.querySelector('canvas')
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(25, innerWidth / innerHeight, 2, 6000)
scene.background = new T.Color(0x272b31)
const controls = new OrbitControls(camera, canvas)
const renderer = await rendererFor(canvas, scene, camera)
renderer.shadowExtent(65)
scene.children.find((o) => o.castShadow && o.isDirectionalLight).shadow.camera.far = 1100
scene.add(await workMat(renderer.anisotropy))
const meter = createMultimeter(),
  scope = createOscilloscope()
scene.add(meter.group, meter.probes, scope.group, scope.probes)
function shade(x, y, z, w, d) {
  const o = contact()
  o.scale.set(w / 83, d / 54, 1)
  o.material.opacity = 0.38
  o.position.set(x, y + 0.04, z)
  scene.add(o)
  return o
}
scope.group.position.set(0, -10.55, -153)
shade(0, -10.55, -153, 294, 102)
meter.group.position.set(-219, 4.93, 149)
meter.group.rotation.x = -Math.PI / 2
const meterShadow = shade(-219, -8.5, 86, 65, 119)
meter.setTip('red', [-94, 3.27, 87], [-0.13, -0.39, -0.96])
meter.setTip('black', [-60, 3.27, 87], [-0.32, -0.39, -0.91])
for (const x of [-94, -60]) post(x, 87, 3.27)
function post(x, z, top = 5.68) {
  box(scene, mat(0x1a1922), x, -5.86, z, 3.4, 5.26, 3.4, 0.32)
  box(scene, mat(0xf1c16c, 0.26, 0.78), x, (top - 3.28) / 2, z, 0.64, top + 3.28, 0.64, 0.06)
  return V(x, 3.5, z)
}
for (const side of [-1, 1]) {
  const x = 115 + side * 62
  scope.setProbe(side < 0 ? 1 : 2, {
    tip: post(x, 157),
    tipDirection: [-side * 0.73, -0.32, 0.59],
    ground: post(x + side * 26, 178),
  })
}
meter.update()
scope.update()

let run = true,
  measure = true,
  time = 50e-6
const sampleRate = 10e6,
  dt = 1 / sampleRate
const tx = new Float32Array(10000),
  rx = new Float32Array(tx.length)
let lp = 0,
  hp = 0
for (let i = 0; i < tx.length; i++) {
  tx[i] = 3.3 * ([1, 1, 0, 1, 0, 0, 1, 1, 0, 1][Math.floor(i / 1000)] ^ (i % 1000 >= 500))
  lp += (tx[i] - lp) * 0.035
  hp += (lp - hp) * 0.0025
  rx[i] = 0.34 * (lp - hp) + 0.009 * Math.sin(i * 0.103)
}
function wave() {
  scope.setScreen({
    run,
    timePerDiv: time,
    sampleRate,
    trigger: { source: 'CH1', level: 1.65, time: 0.0005 },
    channels: [
      { on: true, data: tx, dt, voltsPerDiv: 1, offset: 0.46, coupling: 'DC', probe: 10 },
      { on: true, data: rx, dt, voltsPerDiv: 0.5, offset: -0.36, coupling: 'AC', probe: 10 },
    ],
    measurements: measure ? ['Vpp', 'Vavg', 'Freq', 'Period', 'Duty'] : [],
  })
}
wave()
function draw(shadow = false) {
  renderer.draw(null, shadow)
}
function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.resize(innerWidth, innerHeight)
  draw(true)
}
const views = {
  lab: ['Çalışma masası', [-19, 26, 20], [86, 572, 944]],
  meter: ['Multimetre', [-219, 20, 86], [0, 313, 0.1]],
  meterAngle: ['Multimetre · çapraz', [-219, 21, 87], [111, 238, 199]],
  dial: ['Kademe anahtarı', [-219, 20, 88], [0, 156, 6]],
  lcd: ['LCD', [-219, 17, 40], [0, 94, 0.1]],
  meterBack: ['Multimetre · arka kapak', [-219, 62, 58], [-84, 135, 336]],
  scope: ['Osiloskop', [0, 82, -126], [0, 93, 495]],
  scopeAngle: ['Osiloskop · çapraz', [0, 76, -139], [320, 165, 464]],
  rear: ['Arka panel', [0, 78, -153], [200, 160, -517]],
  panel: ['Ön panel', [92, 71, -96], [25, 68, 344]],
  screen: ['Ekran', [-69, 69, -100], [0, 8, 235]],
  bnc: ['BNC girişleri', [87, 24, -73], [70, 46, 161]],
  hook: ['Kanca', [53, 3.5, 157], [8, 11, 23]],
  clip: ['Krokodil', [23, 5, 182], [32, 28, 21]],
  probe: ['Prob uçları', [36, 12, 167], [10, 67, 86]],
  tips: ['Multimetre probları', [-69, 10, 135], [136, 160, 129]],
  leads: ['Kablolar', [0, 0, 56], [0, 1750, 0.1]],
}
const select = document.querySelector('select')
for (const [id, [name]] of Object.entries(views)) select.add(new Option(name, id))
function view(id) {
  const [, target, eye] = views[id]
  select.value = id
  const back = id === 'meterBack'
  meter.group.rotation.set(back ? 0.26 : -Math.PI / 2, back ? Math.PI : 0, 0, 'YXZ')
  meter.group.position.set(-219, back ? -4.8 : 4.93, back ? 70 : 149)
  meterShadow.visible = !back
  meter.update()
  controls.target.set(...target)
  camera.position.copy(controls.target).add(V(...eye))
  controls.update()
  draw(true)
}
select.onchange = () => view(select.value)
for (const [name, key, state] of [
  ['dc', 'DCV20', { text: '3.30' }],
  ['ohm', 'OHM20k', { text: '10.02' }],
  ['over', 'diode', { text: '1' }],
  ['icons', 'DCV1000', { text: '-1.999', hv: true, battery: true, buzzer: true }],
]) {
  document.getElementById(name).onclick = () => {
    meter.setDial(key)
    meter.setReading(state)
    view(name === 'icons' ? 'lcd' : 'meter')
    draw(true)
  }
}
document.querySelector('#wave').onclick = () => {
  time = time === 50e-6 ? 100e-6 : 50e-6
  scope.setKnob('time', time === 50e-6 ? 0 : -0.7)
  wave()
  view('screen')
}
document.querySelector('#run').onclick = (e) => {
  run = !run
  e.target.textContent = run ? 'Durdur' : 'Çalıştır'
  scope.pressButton('runStop', run ? 0 : 1)
  wave()
  draw(true)
}
document.querySelector('#measure').onclick = () => {
  measure = !measure
  wave()
  view('screen')
}
window.addEventListener('resize', resize)
resize()
view('lab')
controls.addEventListener('change', () => draw())
window.lab = { meter, scope, view, views, draw, wave, scene, camera }
