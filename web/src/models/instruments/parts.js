import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const V = (x, y, z) => new T.Vector3(x, y, z)
export const mat = (color, roughness = 0.51, metalness = 0, options = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...options })

export function palette() {
  return {
    black: mat(0x17181c),
    void: mat(0x060609, 0.89),
    rubber: mat(0x222229, 0.68),
    chrome: mat(0xdedbd6, 0.23, 0.91),
    brass: mat(0xd2a158, 0.29, 0.84),
    white: mat(0xeeeae2, 0.37),
    steel: mat(0x98989b, 0.35, 0.83),
    lens: mat(0x303441, 0.17, 0.25, { transparent: true, opacity: 0.085, depthWrite: false }),
  }
}

function place(p, o, name, x, y, z) {
  o.name = name
  o.position.set(x, y, z)
  p?.add(o)
  return o
}
export function group(p, name, x = 0, y = 0, z = 0) {
  return place(p, new T.Group(), name, x, y, z)
}
export function mesh(p, geo, m, x = 0, y = 0, z = 0, name = 'Parça') {
  const o = place(p, new T.Mesh(geo, m), name, x, y, z)
  o.receiveShadow = o.castShadow = !m.transparent
  return o
}
export function box(p, m, x, y, z, w, h, d, r = 0.25, n = 1) {
  return mesh(p, r ? new RoundedBoxGeometry(w, h, d, n, r) : new T.BoxGeometry(w, h, d), m, x, y, z)
}
// Turn a profile of [axial distance, radius] around the local +Z axis.
export function turn(p, m, x, y, z, profile, n = 40) {
  const g = new T.LatheGeometry(
    profile.map(([a, r]) => new T.Vector2(r, a)),
    n,
  )
  return mesh(p, g.rotateX(Math.PI / 2), m, x, y, z)
}
export function disc(p, m, x, y, z, r, d, b = 0.14, n = 40) {
  b = Math.min(d * 0.45, r * 0.45, b)
  return turn(
    p,
    m,
    x,
    y,
    z,
    [
      [0, 0],
      [0, r - b],
      [b, r],
      [d - b, r],
      [d, r - b],
      [d, 0],
    ],
    n,
  )
}
export function ring(p, m, x, y, z, r, t, n = 40) {
  return mesh(p, new T.TorusGeometry(r, t, 8, n), m, x, y, z)
}
export function line(p, m, points, r, steps = 28, n = 10) {
  return mesh(p, new T.TubeGeometry(new T.CatmullRomCurve3(points.map((a) => V(...a))), steps, r, n), m)
}
// Bevelled extrusion with independently specified in-plane corner radius.
export function solid(p, m, x, y, z, shape, d, b = 0.18) {
  return mesh(
    p,
    new T.ExtrudeGeometry(shape, {
      depth: d - 2 * b,
      bevelEnabled: b > 0,
      bevelThickness: b,
      bevelSize: b,
      bevelSegments: 2,
      curveSegments: 6,
    }),
    m,
    x,
    y,
    z + b,
  )
}
export function rect(w, h, r) {
  const s = new T.Shape(),
    x = w / 2,
    y = h / 2
  s.moveTo(-x + r, -y)
  s.lineTo(x - r, -y)
  s.quadraticCurveTo(x, -y, x, -y + r)
  s.lineTo(x, y - r)
  s.quadraticCurveTo(x, y, x - r, y)
  s.lineTo(-x + r, y)
  s.quadraticCurveTo(-x, y, -x, y - r)
  s.lineTo(-x, -y + r)
  s.quadraticCurveTo(-x, -y, -x + r, -y)
  return s
}
export function rim(p, m, x, y, z, w, h, r, d, lip, b) {
  const shape = rect(w, h, r)
  shape.holes.push(rect(w - 2 * lip, h - 2 * lip, Math.max(0.3, r - lip)))
  return solid(p, m, x, y, z, shape, d, b)
}
export function canvas(w, h, px) {
  const c = document.createElement('canvas')
  c.width = px
  c.height = Math.round((px * h) / w)
  const g = c.getContext('2d')
  g.scale(c.width / w, c.height / h)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 16
  return { g, map }
}
export function label(g, str, x, y, h, color = '#f5f6f8', max = 1e4, weight = 600, align = 'center') {
  g.fillStyle = color
  g.font = weight + ' ' + h + 'px Arial, sans-serif'
  g.textAlign = align
  g.textBaseline = 'middle'
  g.fillText(str, x, y, max)
}
export function patch(g, x, y, w, h, r, fill, stroke, lw = 0.2) {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  if (fill) {
    g.fillStyle = fill
    g.fill()
  }
  if (stroke) {
    g.lineWidth = lw
    g.strokeStyle = stroke
    g.stroke()
  }
}
export function ink(g, path, color = '#fff', w = 0.2) {
  g.strokeStyle = color
  g.lineWidth = w
  g.stroke(new Path2D(path))
}
export function face(p, m, x, y, z, w, h, name = 'Baskı') {
  const o = mesh(p, new T.PlaneGeometry(w, h), m, x, y, z, name)
  o.castShadow = false
  return o
}
export function print(p, x, y, z, w, h, px, draw, base) {
  const { g, map } = canvas(w, h, px)
  if (base) {
    g.fillStyle = base
    g.fillRect(0, 0, w, h)
  }
  draw(g)
  return face(p, mat(0xffffff, 0.58, 0, { map, transparent: !base, depthWrite: !!base }), x, y, z, w, h)
}
export function screw(p, c, x, y, z, r) {
  disc(p, c.void, x, y, z, r, 0.13, 0.05, 24)
  disc(p, c.steel, x, y, z + 0.08, r * 0.77, 0.3, 0.12, 24)
  for (const a of [0.32, 1.89]) box(p, c.void, x, y, z + 0.38, r * 1.08, 0.24, 0.04, 0).rotation.z = a
}

// Batch rigid subassemblies only. Buttons, dials and cable buffers stay independent.
export function batch(root, exclude = []) {
  const buckets = new Map()
  root.updateWorldMatrix(true, true)
  const inv = root.matrixWorld.clone().invert()
  function visit(o) {
    if (exclude.includes(o)) return
    if (o.isMesh && !o.material.map && !o.material.transparent) {
      if (!buckets.has(o.material)) buckets.set(o.material, [])
      buckets.get(o.material).push(o)
    }
    o.children.forEach(visit)
  }
  visit(root)
  for (const [m, objects] of buckets) {
    if (objects.length < 2) continue
    const geometries = objects.map((o) => {
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
      o.removeFromParent()
      return geo
    })
    mesh(root, mergeGeometries(geometries), m, 0, 0, 0, root.name + ' · ' + m.color.getHexString())
    geometries.forEach((g) => g.dispose())
  }
}
export function cleanup(...roots) {
  const resources = new Set()
  for (const root of roots) {
    root.removeFromParent()
    root.traverse((o) => {
      if (!o.isMesh) return
      resources.add(o.geometry)
      resources.add(o.material)
      for (const v of Object.values(o.material)) if (v?.isTexture) resources.add(v)
    })
  }
  for (const r of resources) r.dispose()
}
