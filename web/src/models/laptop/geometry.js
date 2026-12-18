import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// All profiles lie in XY, front normal +Z. Rotate -π/2 around X for the deck.
export const up = -Math.PI / 2
export const material = (color, metalness = 0, roughness = 0.5, options = {}) =>
  new T.MeshStandardMaterial({ color, metalness, roughness, ...options })

export function mesh(parent, name, geometry, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0) {
  const m = new T.Mesh(geometry, mat)
  m.position.set(x, y, z)
  m.rotation.set(rx, ry, 0)
  m.name = name
  m.castShadow = m.receiveShadow = true
  parent.add(m)
  return m
}

export function outline(w, h, r, x = 0, y = 0, n = 8) {
  const points = []
  for (let i = 0; i < 4; i++) {
    const cx = x + (i === 0 || i === 3 ? 1 : -1) * (w / 2 - r)
    const cy = y + (i < 2 ? 1 : -1) * (h / 2 - r)
    for (let j = 0; j <= n; j++) {
      const a = ((i + j / n) * Math.PI) / 2
      points.push(new T.Vector2(cx + r * Math.cos(a), cy + r * Math.sin(a)))
    }
  }
  return points
}

export function face(points, holes = []) {
  const shape = new T.Shape(points)
  shape.holes = holes.map((p) => new T.Path(p))
  return new T.ShapeGeometry(shape)
}

// Lathe-like strips around a rectangular perimeter. Each pair is [depth, inset].
// Keep normals split at machined edges, smooth around corners.
export function shell(
  w,
  h,
  radius,
  sections,
  {
    top = true,
    bottom = true,
    holes = [],
    sidesOpen = false,
    steps = 8,
    ring = (d) => outline(w - 2 * d, h - 2 * d, radius - d, 0, 0, steps),
  } = {},
) {
  const pos = [],
    idx = [],
    uv = [],
    joins = []
  for (let j = 1; j < sections.length; j++) {
    const [z0, d0] = sections[j - 1],
      [z1, d1] = sections[j]
    const a = ring(d0, z0),
      b = ring(d1, z1),
      count = a.length
    const vertices = []
    for (let i = 0; i < count; i++) {
      const k = (i + 1) % count
      if (sidesOpen && d0 === 0 && d1 === 0 && Math.abs(a[i].y - a[k].y) > h / 2) continue
      const v = pos.length / 3
      pos.push(a[i].x, a[i].y, z0, a[k].x, a[k].y, z0, b[k].x, b[k].y, z1, b[i].x, b[i].y, z1)
      vertices[i] = v
      uv.push(a[i].x + a[i].y, z0, a[k].x + a[k].y, z0, b[k].x + b[k].y, z1, b[i].x + b[i].y, z1)
      idx.push(v, v + 1, v + 2, v, v + 2, v + 3)
    }
    vertices.forEach((v, i) => {
      const next = vertices[(i + 1) % count]
      if (next !== undefined) joins.push([v, next])
    })
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  const normals = g.attributes.normal
  for (const [i, j] of joins) {
    const a = new T.Vector3().fromBufferAttribute(normals, i + 1)
    const b = new T.Vector3().fromBufferAttribute(normals, j)
    if (a.dot(b) < 0.85) continue
    a.add(b).normalize()
    for (const v of [i + 1, i + 2, j, j + 3]) normals.setXYZ(v, a.x, a.y, a.z)
  }
  const pieces = [g]
  if (top) {
    const [z, d] = sections.at(-1)
    pieces.push(face(ring(d, z), holes).translate(0, 0, z))
  }
  if (bottom) {
    const [z, d] = sections[0]
    const back = face(ring(d, z))
    back.index.array.reverse()
    back.computeVertexNormals()
    pieces.push(back.translate(0, 0, z))
  }
  return pieces.length === 1 ? g : mergeGeometries(pieces)
}

export function slab(w, h, depth, radius, bevel = 0.1, steps = 8) {
  return shell(
    w,
    h,
    radius,
    [
      [0, bevel],
      [bevel, 0],
      [depth - bevel, 0],
      [depth, bevel],
    ],
    { steps },
  )
}

// Batch only static, immediate children. Moving keys and the pivot stay independent.
export function batch(parent, except = []) {
  const buckets = new Map()
  for (const m of parent.children) {
    if (!m.isMesh || except.includes(m)) continue
    if (!buckets.has(m.material)) buckets.set(m.material, [])
    buckets.get(m.material).push(m)
  }
  for (const [mat, parts] of buckets) {
    if (parts.length < 2) continue
    const geo = mergeGeometries(
      parts.map((m) => {
        m.updateMatrix()
        return m.geometry.applyMatrix4(m.matrix)
      }),
    )
    parent.remove(...parts)
    mesh(parent, parts[0].name, geo, mat)
  }
}

export function canvasMap(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 12
  return map
}
