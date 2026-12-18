import * as T from 'three'
import { grid } from '../circuit/components.js'

// Vite tracks additions to these globs during parallel model development.
const modules = import.meta.glob(['./parts/*.js', './nucleo/nucleo.js'])
const factories = {}
export async function loadModels() {
  await Promise.all(
    Object.entries(modules).map(async ([path, load]) => {
      if (/common\.js$/.test(path)) return
      try {
        Object.assign(factories, await load())
      } catch (e) {
        console.warn('Model yüklenemedi', path, e)
      }
    }),
  )
}
export function position(h) {
  const { x, z } = grid.get(h)
  return new T.Vector3(x, 0, z)
}
function temporary(p, pins) {
  const g = new T.Group()
  const dims = {
    breadboard: [84, 8.5, 54.3, 0xeeeeee],
    nucleo: [50.29, 1.6, 18.54, 0xffffff],
    dip8: [9.27, 3.3, 6.35, 0x151515],
    bpw34: [3.2, 5.4, 4.3, 0x555555],
    irLed: [8.7, 5, 5, 0x485e87],
    electrolytic: [5, 11, 5, 0x242424],
    ceramic: [3, 5, 2, 0xe89d32],
    to92: [4.7, 5, 3.5, 0x191919],
    resistor: [2.4, 6.3, 2.4, 0xdeba92],
    wire: [2, 14, 2, p.color],
  }
  const [w, h, d, color] = dims[p.type]
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color }))
  if (pins.length) for (const pin of pins) m.position.addScaledVector(pin, 1 / pins.length)
  m.position.y = h / 2
  if (p.type === 'breadboard') m.position.y = -4.25
  if (p.type === 'nucleo') m.position.set(16.25, 3.3, 0)
  if (p.type === 'irLed') m.position.x += 5
  g.add(m)
  g.userData = { temporary: true, info: { title: p.value, description: 'Geçici model' } }
  return g
}
const colors = {
  red: 0xe12622,
  orange: 0xf97516,
  green: 0x0ba75a,
  black: 0x17171b,
  white: 0xf6f4de,
  yellow: 0xffca05,
}
export function model(p) {
  const pins = p.holes.map(position),
    [a, b, c] = pins
  const f = factories
  let g
  switch (p.type) {
    case 'breadboard':
      g = f.createBreadboard400?.({ ref: p.ref })
      break
    case 'wire':
      g = f.createJumper?.({ from: a, to: b, color: colors[p.color], lean: p.lean, lift: p.lift })
      break
    case 'resistor':
      g = f.createResistor?.({ pins, ohms: p.ohms, bands: 4, mount: p.mount, body: 'carbon' })
      break
    case 'ceramic':
      g = f.createCeramicCap?.({ pins, code: p.code, style: p.style })
      break
    case 'electrolytic':
      g = f.createElectrolytic?.({
        pins: { plus: a, minus: b },
        uF: p.uF,
        volts: 16,
        diameter: p.uF === 100 ? 6.3 : 5,
        height: 11,
      })
      break
    case 'to92':
      g = f.createTO92?.({ pins: { E: a, B: b, C: c }, face: new T.Vector3(...p.face), marking: ['2N2222A'] })
      break
    case 'irLed':
      g = f.createIRLed?.({
        pins: { anode: a, cathode: b },
        aim: new T.Vector3(...p.aim),
        variant: 'TSAL6200',
      })
      break
    case 'bpw34':
      g = f.createBPW34?.({ pins: { anode: a, cathode: b }, face: new T.Vector3(...p.face), shroud: true })
      break
    case 'dip8':
      g = f.createDIP8?.({
        pin1: a,
        toward: new T.Vector3(...p.toward),
        marking: ['MCP6022', 'I/P', '2547', 'e3'],
      })
      break
    case 'nucleo':
      g = f.createNucleoL011K4?.({})
      break
  }
  g ??= temporary(p, pins)
  if (p.type === 'nucleo') {
    g.position.lerpVectors(a, pins[15], 0.5)
    g.rotation.y = p.rotation
  }
  g.userData.ref = p.ref
  return g
}
