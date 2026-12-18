import * as T from 'three'
import { mesh, material, face, outline, shell, slab, batch, canvasMap } from './geometry.js'

// Each connector has its own local XY aperture, opening towards +Z.
const sockets = [
  ['usbC', -1, -82, 9.2, 3.55, 1.76],
  ['usbA1', -1, -57, 14.1, 6.35, 0.7],
  ['usbA2', -1, -30, 14.1, 6.35, 0.7],
  ['usbAR', 1, -74, 14.1, 6.35, 0.7],
  ['jack', 1, -50, 5.4, 5.4, 2.7],
  ['sd', 1, -21, 25.8, 2.7, 0.65],
]

function markings(alloy, side, geometry) {
  const map = canvasMap(4096, 160),
    c = map.image.getContext('2d')
  const grain = alloy.map.image
  // Grain and markings share the side panel UVs, so the print cannot z-fight.
  c.fillStyle = c.createPattern(grain, 'repeat')
  c.fillRect(0, 0, 4096, 160)
  c.fillStyle = c.strokeStyle = '#36383d'
  c.translate(2048, 80)
  c.scale(4096 / 205, 20)
  c.lineWidth = 0.23
  c.lineJoin = c.lineCap = 'round'
  function symbol(x, path) {
    c.save()
    c.translate(x, 0)
    c.stroke(new Path2D(path))
    c.restore()
  }
  const usb =
    'M-2 0 H2.45 L1.63 -.44 V.44 L2.45 0 M-1.42 0 L-.4 -1.05 H.37 M-.55 0 L.42 1 H1.08 M.92 .8 H1.32 V1.2 H.92 Z M.5 -1 A.2 .2 0 1 0 .5 -1.1 M-1.9 .25 A.27 .27 0 1 0 -2 .25 Z'
  if (side < 0) {
    symbol(-43.5, usb)
    symbol(-70.2, usb)
    symbol(-90.8, 'M.32 -1.5 L-.96 .28 H.07 L-.32 1.5 L.96 -.28 H-.07 Z')
  } else {
    symbol(61.7, usb)
    symbol(
      42.3,
      'M-1.43 .7 V-.17 A1.43 1.43 0 0 1 1.43 -.17 V.7 M-1.43 .14 H-.86 V1.14 H-1.43 Z M1.43 .14 H.86 V1.14 H1.43 Z',
    )
    c.font = 'bold 2.2px Arial'
    c.fillText('SD', 1, 0.8)
  }
  const uv = geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 205 + 0.5, uv.getY(i) / 8 + 0.5)
  const mat = alloy.clone()
  map.colorSpace = T.NoColorSpace
  mat.map = map
  return mat
}

export function connectors(base, { alloy, chrome, dark }) {
  const ports = {}
  const gold = material(0xe4ad54, 0.72, 0.32),
    blue = material(0x1b5284, 0.05, 0.36)
  const graphite = material(0x242529, 0.28, 0.46)
  const y = 7.55
  for (const side of [-1, 1]) {
    const panel = new T.Group(),
      holes = []
    panel.position.set(side * 156.5, y, 0)
    panel.rotation.y = (side * Math.PI) / 2
    panel.name = side < 0 ? 'Sol bağlantılar' : 'Sağ bağlantılar'
    base.add(panel)
    for (const [id, sign, z, w, h, r] of sockets) {
      if (sign !== side) continue
      const x = -side * z
      const local = new T.Vector3(side * 156.5, y, z)
      ports[id] = {
        get position() {
          return local.clone().applyMatrix4(base.matrixWorld)
        },
        get direction() {
          return new T.Vector3(side, 0, 0).transformDirection(base.matrixWorld)
        },
      }
      const a = id.startsWith('usbA'),
        usb = id.startsWith('usb')
      const lip = id === 'jack' ? 0.92 : a ? 0.42 : 0.31
      holes.push(outline(w, h, r, x))
      function part(g, m, dx = 0, dy = 0, dz = 0) {
        mesh(panel, id, g, m, x + dx, dy, dz)
      }
      const open = { top: false, bottom: false }
      part(
        shell(
          w,
          h,
          r,
          [
            [0, 0],
            [-0.16, 0.17],
          ],
          open,
        ),
        chrome,
      )
      part(
        shell(
          w,
          h,
          r,
          [
            [-0.16, 0.17],
            [-0.18, lip],
            [-2.9, lip],
          ],
          open,
        ),
        usb ? graphite : dark,
      )
      part(
        shell(
          w,
          h,
          r,
          [
            [-2.9, lip],
            [-10, lip],
          ],
          open,
        ),
        dark,
      )
      part(face(outline(w, h, r)), dark, 0, 0, -10)
      if (a) {
        part(slab(11.4, 1.72, 8.7, 0.19, 0.07), blue, 0, 1.43, -9.9)
        for (let i = 0; i < 4; i++) {
          part(new T.BoxGeometry(1, 0.25, 5), gold, (i - 1.5) * 2.57, 0.5, -4.45)
        }
        for (const dx of [-3.3, 3.3]) {
          part(new T.BoxGeometry(1.7, 0.32, 3.4), chrome, dx, -2.59, -3.88)
        }
      } else if (usb) {
        part(slab(6.85, 0.77, 8.7, 0.36, 0.08), graphite, 0, 0, -9.9)
        for (let i = 0; i < 12; i++) {
          part(new T.BoxGeometry(0.21, 0.81, 1.6), gold, (i - 5.5) * 0.5, 0, -2.35)
        }
      } else if (id === 'jack') {
        part(new T.TorusGeometry(2.12, 0.24, 10, 48), chrome, 0, 0, -0.24)
      } else part(slab(24, 1.48, 5, 0.4, 0.1), graphite, 0, 0, -9.7)
    }
    const edge = 102.5
    const wall = face(
      [
        [-edge, -4],
        [edge, -4],
        [edge, 4],
        [-edge, 4],
      ].map(([x, y]) => new T.Vector2(x, y)),
      holes,
    )
    mesh(panel, 'Yan duvar', wall, markings(alloy, side, wall))
    batch(panel)
  }
  return ports
}
