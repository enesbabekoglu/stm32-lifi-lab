import * as T from 'three'
import { up, mesh, material, outline, shell, face, slab, batch, canvasMap } from './geometry.js'
import { keyboard, typingAt } from './keyboard.js'
import { connectors } from './ports.js'
import { createScreen } from './screen.js'

export { typingAt }
export { banner, messageLines } from './screen.js'

function finishes() {
  const grain = canvasMap(512, 512),
    ctx = grain.image.getContext('2d')
  const data = ctx.createImageData(512, 512)
  let seed = 89
  for (let i = 0; i < data.data.length; i += 4) {
    seed = Math.imul(seed, 1664525) + 1013904223
    data.data.fill(218 + (seed >> 26), i, i + 3)
    data.data[i + 3] = 255
  }
  ctx.putImageData(data, 0, 0)
  grain.colorSpace = T.NoColorSpace
  grain.wrapS = grain.wrapT = T.RepeatWrapping
  grain.repeat.setScalar(1 / 46)
  return {
    alloy: material(0xa5a9b0, 0.75, 0.41, { map: grain }),
    chrome: material(0xd3d7da, 0.93, 0.23),
    dark: material(0x090a0c, 0.03, 0.62),
    rubber: material(0x202127, 0, 0.78),
    gunmetal: material(0x414348, 0.7, 0.34),
  }
}

function speakers(base) {
  const map = canvasMap(128, 2048)
  const c = map.image.getContext('2d')
  c.fillStyle = '#fff'
  c.fillRect(0, 0, 128, 2048)
  for (let i = 0; i < 90; i++)
    for (let j = 0; j < 5; j++) {
      const x = j * 23 + 18,
        y = i * 22.6 + 16
      const g = c.createRadialGradient(x, y, 4, x, y, 9)
      g.addColorStop(0, '#141415')
      g.addColorStop(0.72, '#262729')
      g.addColorStop(1, '#fff')
      c.fillStyle = g
      c.fillRect(x - 9, y - 9, 18, 18)
    }
  const mat = material(0x999da3, 0.72, 0.41, { map, bumpMap: map, bumpScale: 0.18, metalnessMap: map })
  for (const sign of [-1, 1])
    mesh(base, 'Hoparlör', new T.PlaneGeometry(6.1, 97.6), mat, sign * 149.3, 12.153, -29, up)
}

// The thumb recess fades into the front wall over the final 3 mm of height.
function deckRing(d, y) {
  const points = outline(313 - 2 * d, 221 - 2 * d, 8 - d)
  const inset = []
  for (const sign of [-1, 1]) {
    for (let j = 0; j <= 14; j++) {
      const t = sign < 0 ? 1 - j / 14 : j / 14
      const depth = ((3.05 * (1 + Math.cos(Math.PI * t))) / 2) * T.MathUtils.smoothstep(y, 8.25, 12.15)
      inset.push(new T.Vector2(sign * (33 + 10 * t), -110.5 + d + depth))
    }
  }
  points.splice(27, 0, ...inset)
  return points
}

function chassis(base, m) {
  const { alloy, chrome, dark, rubber, gunmetal } = m
  function deck(name, geo, mat, y, z = 0, x = 0) {
    return mesh(base, name, geo, mat, x, y, z, up)
  }
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      deck('Kauçuk ayak', slab(36, 7.5, 1.32, 3.72, 0.42), rubber, 0, end * 93, side * 122)
      deck('Alt kapak vidası', slab(3.7, 3.7, 0.22, 1.85, 0.08), gunmetal, 1.06, end * 96, side * 79)
    }
  }
  deck(
    'Alt kapak',
    shell(312.8, 220.8, 8, [
      [0, 5],
      [0.23, 3.4],
      [0.74, 1.9],
      [1.73, 0.26],
      [2.11, 0],
    ]),
    alloy,
    1.2,
  )
  deck('Kapak contası', slab(312.4, 220.4, 0.32, 8, 0.06), gunmetal, 3.28)
  deck(
    'Kasa',
    shell(
      313,
      221,
      8,
      [
        [3.55, 0],
        [8.25, 0],
        [9.1, 0],
        [10.8, 0],
        [11.55, 0],
        [11.9, 0.19],
      ],
      { sidesOpen: true, top: false, ring: deckRing },
    ),
    alloy,
    0,
  )
  deck(
    'Kesim',
    shell(
      313,
      221,
      8,
      [
        [11.9, 0.19],
        [12.12, 0.56],
      ],
      { top: false, bottom: false, ring: deckRing },
    ),
    chrome,
    0,
  )
  const holes = [
    outline(283, 114, 5.1, 0, 29),
    outline(123, 76, 3.2, 0, -67.8),
    ...[-1, 1].map((s) => outline(6, 97.5, 0.1, s * 149.3, 29)),
  ]
  deck('Avuç dayanağı', face(deckRing(0.56, 12.12), holes), alloy, 12.12)
  deck(
    'Klavye çerçevesi',
    shell(
      283,
      114,
      5.1,
      [
        [0, 0],
        [-0.18, 0.55],
        [-1.32, 1.28],
        [-1.62, 1.9],
      ],
      { bottom: false },
    ),
    alloy,
    12.12,
    -29,
  )
  deck(
    'Dokunmatik yüzey kenarı',
    shell(
      123,
      76,
      3.2,
      [
        [0, 0],
        [-0.35, 0.42],
      ],
      { top: false, bottom: false },
    ),
    chrome,
    12.12,
    67.8,
  )
  deck('Çerçeve aralığı', slab(122.3, 75.3, 0.15, 2.8, 0.04), dark, 11.56, 67.8)
  deck(
    'Cam dokunmatik yüzey',
    slab(121.5, 74.5, 0.32, 2.5, 0.12),
    material(0x858991, 0.48, 0.42),
    11.69,
    67.8,
  )
  speakers(base)
  for (const [x, length, r, mat] of [
    [0, 182, 3.9, dark],
    ...[-1, 1].flatMap((s) => [
      [s * 92.8, 3.5, 4, gunmetal],
      [s * 95.2, 1, 4.08, chrome],
      [s * 107.6, 23.5, 4.1, alloy],
      [s * 120, 1.2, 3.9, gunmetal],
    ]),
  ]) {
    mesh(base, 'Menteşe', new T.CylinderGeometry(r, r, length, 48).rotateZ(Math.PI / 2), mat, x, 11.94, -105)
  }
  const setPressedKeys = keyboard(base, dark, gunmetal)
  const ports = connectors(base, m)
  batch(base)
  return { setPressedKeys, ports }
}

function display(lid, m, side) {
  const { alloy, chrome, dark, rubber, gunmetal } = m
  mesh(
    lid,
    'Alüminyum kapak',
    shell(313, 221, 8, [
      [0, 2],
      [0.29, 0.86],
      [0.85, 0.2],
      [1.44, 0],
      [3.55, 0],
      [3.77, 0.25],
    ]),
    alloy,
    0,
    105,
    -4.45,
  )
  mesh(lid, 'Kenar contası', slab(311.9, 219.9, 0.71, 7.57, 0.16), rubber, 0, 105, -0.72)
  const bezel = material(0x080a0d, 0.23, 0.32)
  mesh(
    lid,
    'Ekran çerçevesi',
    shell(
      310,
      218,
      6.8,
      [
        [0, 0.07],
        [0.07, 0],
        [0.11, 0],
        [0.18, 0.07],
      ],
      { holes: [outline(301.52, 188.42, 0.22, 0, 7)] },
    ),
    bezel,
    0,
    105,
    -0.1,
  )
  const screen = createScreen(side)
  const panel = mesh(lid, 'LCD', new T.PlaneGeometry(301.6, 188.5), screen.material, 0, 112, 0.105)
  panel.receiveShadow = panel.castShadow = false
  const dot = (r, x, z, mat) => mesh(lid, 'Kamera', new T.CircleGeometry(r, 40), mat, x, 210.15, z)
  dot(1.63, 0, 0.12, gunmetal)
  dot(1.4, 0, 0.14, dark)
  dot(0.85, 0, 0.16, material(0x14305a, 0.68, 0.17))
  dot(0.25, -0.25, 0.18, chrome)
  for (const x of [-12, 12]) dot(0.39, x, 0.15, dark)
  for (let i = -1; i <= 1; i++)
    mesh(lid, 'İşaret', slab(1.18, 4.2 - Math.abs(i) * 1.7, 0.13, 0.58, 0.04), gunmetal, i * 2, 9, 0.09)
  batch(lid, [panel])
  return screen
}

/** Browser factory. Units mm, origin at the footprint, positive Z toward the user. */
export function createLaptop({ side = 'tx', seed = 1 } = {}) {
  const group = new T.Group(),
    lid = new T.Group()
  group.name = 'Dizüstü · ' + side.toUpperCase()
  lid.name = 'Kapak'
  lid.position.set(0, 12.65, -105)
  group.add(lid)
  const m = finishes()
  const { ports, setPressedKeys } = chassis(group, m)
  const screen = display(lid, m, side)
  function setLid(angleDeg) {
    lid.rotation.x = T.MathUtils.degToRad(90 - T.MathUtils.clamp(angleDeg, 0, 180))
  }
  setLid(110)
  function update() {
    group.updateWorldMatrix(true, true)
  }
  update()
  function dispose() {
    group.removeFromParent()
    const resources = new Set()
    group.traverse((o) => {
      if (!o.isMesh) return
      resources.add(o.geometry)
      resources.add(o.material)
      for (const value of Object.values(o.material)) if (value?.isTexture) resources.add(value)
    })
    resources.forEach((resource) => resource.dispose())
  }
  return {
    group,
    screen,
    setLid,
    setPressedKeys,
    ports,
    typingAt: (text, t0, cps, t) => typingAt(text, t0, cps, t, seed),
    update,
    dispose,
  }
}
