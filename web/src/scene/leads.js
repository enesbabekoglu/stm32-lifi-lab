import * as T from 'three'
import { createJumper } from '../models/parts/jumper.js'
import { position } from '../models/index.js'
import { followSurface } from './bench.js'
import { benchLayout, DESK_Y, MAT_Y } from './benchLayout.js'

const V = (...v) => new T.Vector3(...v)
const { testPins, meterVmid } = benchLayout

// Keep both real Dupont housings. The loose male end points down into the hook.
function testLead(pin, contact, color) {
  const from = position(pin.hole)
  const end = contact.clone().add(V(0, 3, 0))
  const jumper = createJumper({ from, to: end, color })
  const jacket = jumper.getObjectByName('Çok telli kablo')
  const arc = jacket.parent
  const a = from.clone().setY(13.9)
  const b = end.clone().add(V(0, 13.9, 0))
  const curve = new T.CubicBezierCurve3(a, a.clone().setY(36), b.clone().setY(34), b)
  arc.position.setScalar(0)
  arc.rotation.set(0, 0, 0)
  jacket.geometry = new T.TubeGeometry(curve, 60, 0.603, 12)
  return jumper
}

// The stock free loops know about their own instrument only. Retain the
// manufacturer's ends and route the long sections around both breadboards.
function routedLead(probes, index, radius, ground = false) {
  const original = probes.children.filter((o) => o.name === (ground ? 'Şase kablosu' : 'Ölçü kablosu'))[index]
  original.visible = false
  const lead = new T.Mesh(new T.BufferGeometry(), original.material)
  lead.castShadow = lead.receiveShadow = true
  probes.add(lead)
  function route(points) {
    const pos = original.geometry.attributes.position
    // Diametrically opposite vertices give the centre of each end ring.
    const edges = pos.count - original.geometry.index.count / 6
    const center = (i) =>
      V()
        .fromBufferAttribute(pos, i)
        .lerp(V().fromBufferAttribute(pos, i + edges / 2), 0.5)
    const curve = new T.CatmullRomCurve3([center(0), ...points, center(pos.count - edges)])
    curve.getUtoTmapping = (t) => t
    followSurface(curve, radius)
    lead.geometry.dispose()
    lead.geometry = new T.TubeGeometry(curve, 192, radius, 12)
  }
  return { lead, route }
}

export function createLeads(scope, meter) {
  const pins = new T.Group()
  const contacts = {
    ch1: V(-51, 4.5, -40),
    ch2: V(-54, 4.8, 48),
    ground: V(-8, 6, 44),
  }
  const jumpers = {}
  for (const [key, color] of Object.entries({ ch1: 0xffca05, ch2: 0x16bdd6, ground: 0x17171b })) {
    jumpers[key] = testLead(testPins[key], contacts[key], color)
    pins.add(jumpers[key])
  }
  const ch1 = routedLead(scope.probes, 0, 1.56)
  const ch2 = routedLead(scope.probes, 1, 1.56)
  const earth1 = routedLead(scope.probes, 0, 0.74, true)
  const earth2 = routedLead(scope.probes, 1, 0.74, true)
  const red = routedLead(meter.probes, 0, 1.42)
  const black = routedLead(meter.probes, 1, 1.42)
  function place(bases) {
    pins.position.copy(bases.rx.position)
    const contact = (key) => contacts[key].clone().add(pins.position)
    const ground = contact('ground')
    scope.setProbe(1, { tip: contact('ch1'), tipDirection: [1, 0.06, 0.24], ground: ground.clone().setY(4.6) })
    scope.setProbe(2, { tip: contact('ch2'), tipDirection: [1, 0.07, -0.27], ground: ground.clone().setY(7.9) })
    const vm = meterVmid.red
    meter.setTip('red', position(vm.hole).add(bases[vm.side].position), [-0.5, -1, 0.13])
    meter.setTip('black', ground.clone().setY(3.05), [0.24, 0.02, -1])
    const probe = (handle, z) => handle.localToWorld(V(0, 0, z))
    const x = pins.position.x
    const local = (dx, y, z) => V(x + dx, y, z)
    earth1.route([
      local(-94, 2, -25),
      local(-84, -3, -15),
      local(-72, -7, 8),
      local(-57, -7, 30),
      local(-38, -7, 65),
      local(-10, -7.6, 98),
      local(16, 5, 92),
      local(12, 14, 81),
    ])
    earth2.route([
      local(-99, 3, 33),
      local(-88, 3, 26),
      local(-64, 4, 31),
      local(-20, 6, 35),
      local(27, 11, 30),
      local(37, 17, 35),
      local(33, 19, 41),
    ])
    const m = MAT_Y + 1.6,
      d = DESK_Y + 1.6
    ch1.route([
      V(47, 19, -100),
      V(24, 10, -91),
      V(-31, d + 3, -119),
      V(-96, d, -150),
      V(-125, d, -137),
      V(-130, d, -111),
      V(-111, m, -94),
      probe(scope.handles[1], 156),
    ])
    ch2.route([
      V(80, 20, -97),
      V(65, 16, -73),
      V(29, 13, -57),
      V(-20, 9, -44),
      V(-44, m, -30),
      V(-39, m, 20),
      V(-79, m, 57),
      V(-118, m, 86),
      V(-125, m, 108),
      V(-110, m, 117),
      probe(scope.handles[2], 156),
    ])
    const plug = (y) => meter.group.localToWorld(V(60, y, 22.5))
    red.route([
      plug(24.95),
      V(-168, 5, 105),
      V(-141, m, 166),
      V(-72, m, 190),
      V(25, m, 170),
      V(x + 54, m, 109),
      V(x + 106, 0, 75),
      V(x + 113, 65, 14),
      V(x + 82, 115, -4),
      probe(meter.handles.red, 129),
    ])
    black.route([
      plug(12.935),
      V(-181, 5, 133),
      V(-165, m, 198),
      V(-119, m, 213),
      V(-20, m, 199),
      V(x - 80, m, 205),
      V(x - 38, -3, 197),
      probe(meter.handles.black, 132),
    ])
  }
  return { pins, jumpers, place, wires: { ch1, ch2, red, black, earth1, earth2 } }
}
