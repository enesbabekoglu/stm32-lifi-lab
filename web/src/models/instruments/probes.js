import * as T from 'three'
import { V, group, mat, box, turn, disc, ring, line, print, label, batch } from './parts.js'
import { cable } from './cable.js'

const meterBox = [-35, 0, -13, 35, 126, 21],
  scopeBox = [-159, 0, -55, 159, 150, 70]
const point = (p) => (Array.isArray(p) ? V(...p) : V(p.x, p.y, p.z))
const axis = (o) => V(0, 0, 1).applyQuaternion(o.quaternion)
const anchor = (o, z, x = 0, y = 0) => V(x, y, z).applyQuaternion(o.quaternion).add(o.position)

// Probe local +Z goes from the contact into the handle. Local +Y is the
// projection of the vertical pin, so the jaws always bite across the pin.
function aim(o, tip, direction) {
  const z = point(direction).normalize().negate()
  if (!z.lengthSq()) throw new RangeError('Prob yönü sıfır olamaz')
  const x = V(z.z, 0, -z.x)
  if (x.lengthSq() < 1e-8) x.set(1, 0, 0)
  x.normalize()
  o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, V().crossVectors(z, x), z))
  o.position.copy(point(tip))
}

function boot(o, m, z, start, end, n, pitch) {
  const profile = [[0, start]]
  for (let i = 0; i < n; i++) {
    const r = T.MathUtils.lerp(start, end, i / n),
      a = i * pitch
    profile.push(
      [a + pitch * 0.58, r],
      [a + pitch * 0.65, r * 0.79],
      [a + pitch * 0.92, r * 0.79],
      [a + pitch, r - 0.08],
    )
  }
  profile.push([pitch * n, 0])
  turn(o, m, 0, 0, z, profile, 20)
}
function updateRig(body, items) {
  const prev = new T.Matrix4()
  let dirty = true
  function update() {
    body.updateWorldMatrix(true, false)
    if (!dirty && body.matrixWorld.equals(prev)) return
    prev.copy(body.matrixWorld)
    dirty = false
    for (const item of items) item()
  }
  return {
    update,
    changed: () => {
      dirty = true
      update()
    },
  }
}
export function meterLeads(body, c, jacks) {
  const probes = group(null, 'Multimetre probları')
  const handles = {},
    items = []
  for (const color of ['red', 'black']) {
    const red = color === 'red',
      m = red ? mat(0xc41b1c, 0.47) : c.black
    const plug = group(body, color + ' · 4 mm', ...jacks[color].toArray())
    disc(plug, c.chrome, 0, 0, 0.22, 2, 3)
    turn(plug, m, 0, 0, 0, [
      [0.6, 3.86],
      [1, 4.33],
      [6, 4.33],
      [6.4, 4.88],
      [14, 4.88],
      [14.8, 4.38],
      [14.8, 0],
    ])
    box(plug, m, 3, 0, 10.35, 14, 9.35, 9.2, 2.8, 3)
    const exit = group(plug, 'Dirsek', 9, 0, 10.35)
    exit.rotation.y = Math.PI / 2
    boot(exit, m, 0, 4, 2.36, 6, 1.92)
    batch(plug)
    const h = group(probes, color)
    handles[color] = h
    turn(
      h,
      c.chrome,
      0,
      0,
      0,
      [
        [0, 0.04],
        [2.7, 0.66],
        [3, 0.85],
        [14, 0.85],
        [14, 1.38],
        [16, 1.38],
      ],
      32,
    )
    turn(
      h,
      m,
      0,
      0,
      0,
      [
        [14.6, 0],
        [14.6, 1.55],
        [15.2, 2],
        [36, 3.85],
        [39, 4.6],
        [40, 8],
        [40.7, 8.8],
        [43, 8.8],
        [44, 8.08],
        [44.35, 5.35],
        [48, 4.72],
        [95, 4.65],
        [98, 3.7],
      ],
      36,
    )
    for (let i = 0; i < 5; i++) ring(h, m, 0, 0, 48 + i * 2, 4.75, 0.54, 24)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      box(h, m, Math.sin(a) * 4.59, Math.cos(a) * 4.59, 76, 0.87, 0.57, 31).rotation.z = -a
    }
    boot(h, m, 97, 3.8, 2.08, 7, 2.45)
    batch(h)
    const wire = cable(probes, m, 1.42, red ? 882 : 910, red ? 1 : -1, body, meterBox)
    items.push(() =>
      wire(
        exit.localToWorld(V(0, 0, 11.4)),
        anchor(h, 114),
        V(1, 0, 0).transformDirection(body.matrixWorld),
        axis(h),
      ),
    )
    aim(h, [red ? 86 : 57, 1, 138], [red ? -0.63 : 0.23, -0.64, -0.45])
  }
  const { changed, update } = updateRig(body, items)
  update()
  return {
    probes,
    handles,
    update,
    setTip(color, tip, direction) {
      if (!handles[color]) throw new RangeError('Prob: ' + color)
      aim(handles[color], tip, direction)
      changed()
    },
  }
}

function bncPlug(o, c, m, id) {
  turn(
    o,
    c.chrome,
    0,
    0,
    0,
    [
      [3, 5.7],
      [3.3, 6.07],
      [12, 6.07],
      [12.3, 5.7],
      [13, 5.7],
    ],
    40,
  )
  for (const s of [-1, 1]) {
    const slot = group(o, 'Bayonet', s * 6, 0, 8)
    slot.rotation.y = (s * Math.PI) / 2
    box(slot, c.void, 2.12, -1.3, 0.02, 5.4, 1.5, 0.15)
    box(slot, c.void, 0, 0.3, 0.07, 1.9, 3.75, 0.16)
    disc(slot, c.steel, 0, 0.87, 0.06, 0.96, 0.42, 0.13, 20)
  }
  ring(o, c.steel, 0, 0, 3.57, 6.08, 0.18, 32)
  ring(o, c.steel, 0, 0, 9.85, 6.08, 0.21, 32)
  disc(o, m, 0, 0, 10.2, 7.65, 12.6, 0.68, 40)
  for (let i = 0; i < 26; i++) {
    const a = (i * Math.PI) / 13
    box(o, m, 7.59 * Math.sin(a), 7.59 * Math.cos(a), 16.5, 0.81, 0.68, 9.5).rotation.z = -a
  }
  box(o, m, 0, 0, 32.9, 15.7, 15.2, 22, 3.32, 3)
  turn(
    o,
    m,
    0,
    0,
    42,
    [
      [0, 7],
      [6, 5.2],
      [13, 4.97],
    ],
    32,
  )
  disc(o, id, 0, 0, 51.5, 5.4, 2.4, 0.31)
  boot(o, m, 54, 5.1, 2.4, 9, 2.56)
  print(
    o,
    0,
    7.64,
    33,
    11.4,
    16.6,
    256,
    (g) => {
      const col = '#343338'
      label(g, 'PP-150', 5.7, 2, 2.3, col)
      label(g, '150 MHz', 5.7, 5, 1.8, col)
      label(g, '1X / 10X', 5.7, 8, 1.64, col)
      label(g, 'CAT II', 5.7, 11, 1.5, col)
      label(g, '⚠', 5.7, 14, 3.3, col)
    },
    '#eae7d8',
  ).rotation.x = -Math.PI / 2
  batch(o)
}

function hook(h, c, m, id, side) {
  // Spring wire curls back inside the hooked sleeve around a 0.64 mm pin.
  line(
    h,
    c.chrome,
    [
      [-0.54, 0, 4],
      [-0.54, 0, 0.25],
      [-0.45, 0, -0.42],
      [0, 0, -0.61],
      [0.49, 0, -0.42],
      [0.55, 0, 0.21],
      [0.46, 0, 0.67],
    ],
    0.192,
    32,
    12,
  )
  const sleeve = group(h, 'Yaylı kılıf')
  turn(
    sleeve,
    c.black,
    0,
    0,
    0,
    [
      [0.62, 0],
      [0.62, 0.82],
      [0.96, 1.06],
      [8, 1.09],
      [11, 1.41],
      [23, 1.91],
      [23.5, 3.1],
      [24, 3.42],
      [38, 3.42],
      [39, 3],
      [39, 2.5],
    ],
    28,
  )
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI) / 7
    box(sleeve, c.black, Math.sin(a) * 3.32, Math.cos(a) * 3.32, 31, 0.74, 0.56, 12).rotation.z = -a
  }
  disc(h, c.chrome, 0, 0, 34, 2.76, 11)
  ring(h, c.steel, 0, 0, 41.63, 2.79, 0.47)
  turn(
    h,
    m,
    0,
    0,
    44,
    [
      [0, 2.69],
      [0.42, 3.56],
      [10, 3.82],
      [12, 4.41],
      [13, 7.79],
      [13.7, 8.2],
      [15, 8.2],
      [15.7, 7.7],
      [16.3, 4.9],
      [18, 4.65],
      [64, 4.65],
      [65, 4.41],
      [72, 4.17],
      [74, 3.85],
    ],
    36,
  )
  disc(h, id, 0, 0, 108, 4.92, 2.18, 0.34)
  box(h, c.rubber, 0, 4.44, 86, 3.46, 1.07, 16, 0.51, 2)
  const slider = group(h, '1X / 10X')
  box(slider, c.black, 0, 5.15, 89, 2.89, 1.38, 9, 0.58)
  for (let i = 0; i < 8; i++) box(slider, c.key, 0, 5.79, 86 + i * 0.79, 2.48, 0.43, 0.37, 0.14)
  for (const [s, z] of [
    ['1X', 74],
    ['10X', 98],
  ])
    print(h, 0, 4.71, z, 3, 5, 96, (g) => label(g, s, 1.5, 2.5, 2, '#e5e3dd', 2.95)).rotation.x = -Math.PI / 2
  boot(h, m, 117, 3.98, 2.19, 9, 2.22)
  const tap = group(h, 'Şase bağlantısı', side * 2.65, 0, 41.63)
  tap.rotation.y = (side * Math.PI) / 2
  disc(tap, c.steel, 0, 0, 0, 1.17, 4.5)
  turn(
    tap,
    c.black,
    0,
    0,
    2.6,
    [
      [0, 1.49],
      [0.3, 1.65],
      [9, 1.42],
      [13, 1.07],
      [13, 0],
    ],
    24,
  )
  batch(slider)
  batch(sleeve)
  batch(h, [slider, sleeve])
  return { slider, sleeve }
}
function alligator(o, c) {
  const vinyl = mat(0x131318, 0.32)
  for (const s of [-1, 1]) {
    const jaw = group(o, 'Çene', s * 0.73, 0, 0)
    jaw.rotation.y = s * 0.115
    box(jaw, c.chrome, 0.04 * s, 0, 4.6, 0.45, 3.24, 11, 0.17)
    for (let i = 0; i < 4; i++) {
      box(jaw, c.steel, -s * 0.095, 0, i * 1.06 - 0.12, 0.47, 3.22, 0.48, 0.06).rotation.y = 0.78
    }
    box(jaw, c.chrome, -s * 0.76, 1.19 * s, 5, 1.9, 0.45, 6)
    box(jaw, vinyl, 0, 0, 15, 3.07, 5.68, 17.5, 1.5, 2)
  }
  disc(o, c.steel, 0, 2.95, 7.36, 1.2, 5.9).rotation.x = Math.PI / 2
  turn(
    o,
    vinyl,
    0,
    0,
    4,
    [
      [1.5, 1.7],
      [1.8, 2.1],
      [7, 3.6],
      [13, 4.14],
      [18, 3.94],
      [22, 2.49],
      [25, 1.68],
      [30, 1.33],
      [30, 0],
    ],
    32,
  )
  batch(o)
}
export function scopeLeads(body, c, jacks) {
  const probes = group(null, 'Osiloskop probları'),
    handles = {},
    clips = {},
    sleeves = {},
    switches = {},
    items = []
  const m = mat(0x868074, 0.46),
    jacket = mat(0x1a191d, 0.45)
  for (const ch of [1, 2]) {
    const side = ch === 1 ? -1 : 1,
      id = mat(ch === 1 ? 0xffd21a : 0x19c6df, 0.38)
    const plug = group(body, 'BNC ' + ch, ...jacks[ch - 1].toArray())
    bncPlug(plug, c, m, id)
    const h = group(probes, 'PP-150 ' + ch),
      clip = group(probes, 'Krokodil ' + ch)
    const { sleeve, slider } = hook(h, c, m, id, -side)
    sleeves[ch] = sleeve
    switches[ch] = slider
    alligator(clip, c)
    handles[ch] = h
    clips[ch] = clip
    const wire = cable(probes, jacket, 1.56, 1200, side, body, scopeBox)
    const ground = cable(probes, c.black, 0.74, 150, -side, body, scopeBox)
    items.push(() => {
      wire(
        plug.localToWorld(V(0, 0, 76.9)),
        anchor(h, 136.8),
        V(0, 0, 1).transformDirection(body.matrixWorld),
        axis(h),
      )
      ground(
        anchor(h, 41.63, -side * 18.16),
        anchor(clip, 33.86),
        V(-side, 0, 0).applyQuaternion(h.quaternion),
        axis(clip),
      )
    })
    aim(h, [side * 43, 5, 229], [-side * 0.54, -0.64, 0.43])
    aim(clip, [side * 81, 5, 239], [-side * 0.8, -0.26, -0.31])
  }
  const { changed, update } = updateRig(body, items)
  update()
  return {
    probes,
    handles,
    clips,
    sleeves,
    switches,
    update,
    setProbe(ch, { tip, tipDirection, ground }) {
      if (!handles[ch]) throw new RangeError('Kanal: ' + ch)
      const h = handles[ch]
      aim(h, tip, tipDirection)
      const away = point(ground).sub(h.position)
      away.y = 0
      if (away.lengthSq() < 1e-8) away.x = 1
      away.normalize()
      away.y = 0.28
      aim(clips[ch], ground, away.negate())
      changed()
    },
  }
}
