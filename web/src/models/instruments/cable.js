import * as T from 'three'
import { V, mesh } from './parts.js'

// Smooth contact with the workMat perimeter. Inflate before smoothing so even
// the outside of the silicone insulation clears the 2 mm lip.
function floor(p, r) {
  const d = Math.max(Math.abs(p.x) - 375, Math.abs(p.z - 69) - 150)
  return -8.49 + r - 2.04 * T.MathUtils.smoothstep(d, r + 3, r + 17)
}
const up = V(0, 1, 0)
function arch(a, b, da, db, length, side, short, r, right) {
  const k = short ? 6 : 16
  const first = a.clone().addScaledVector(da, k),
    last = b.clone().addScaledVector(db, k)
  const u = last.clone().sub(first)
  u.y = 0
  if (u.lengthSq() < 0.01) u.set(1, 0, 0)
  u.normalize()
  const v = V(-u.z, 0, u.x).multiplyScalar(side)
  const center = first.clone().lerp(last, 0.5)
  // The two bights point in opposite directions. The root search adjusts
  // their lateral reach to the available slack, independent of frame history.
  const forward = V().crossVectors(right, up)
  const lateral = right.multiplyScalar(side)
  const flat = db.clone()
  flat.y = 0
  if (flat.lengthSq() < 0.01) flat.copy(lateral)
  flat.normalize()
  function spline(width) {
    if (!short) {
      const f = Math.min(1, width / 65)
      const near = first.clone().addScaledVector(da, 42 * f)
      const crest = last.clone().addScaledVector(flat, 25 * f)
      const far = crest.clone().addScaledVector(flat, 60 * f)
      const middle = near.clone().lerp(far, 0.5)
      const knot = (from, x, z) => {
        const pt = from
          .clone()
          .addScaledVector(lateral, x * width)
          .addScaledVector(forward, z * width)
        pt.y = T.MathUtils.lerp(pt.y, floor(pt, r), f)
        return pt
      }
      const knee = crest.clone().lerp(far, 0.5)
      knee.y -= f * Math.min(32, (knee.y - floor(knee, r)) * 0.46)
      const start = knot(near, 0.025, 0.07)
      return new T.CatmullRomCurve3([
        a,
        first,
        start,
        knot(near, 0.26, 0.59),
        knot(middle, 0.88, 1.04),
        knot(middle, 1.57, 0.86),
        knot(middle, 1.83, 0.32),
        knot(middle, 1.6, 0.025),
        knot(far, 0.48, 0.005),
        knot(far, 0.09, 0),
        knee,
        crest,
        last,
        b,
      ])
    }
    function bend(t, s, lift) {
      const pt = center
        .clone()
        .lerp(t < 0 ? first : last, Math.abs(t))
        .addScaledVector(u, t * width * 0.46)
        .addScaledVector(v, s * width)
      pt.y += lift * width
      return pt
    }
    return new T.CatmullRomCurve3([
      a,
      first,
      bend(-0.88, 0.34, 0.22),
      bend(-0.6, 0.82, 0.1),
      bend(0, 1, -0.14),
      bend(0.6, 0.82, -0.07),
      bend(0.88, 0.34, 0.08),
      last,
      b,
    ])
  }
  let l = 0,
    h = length * 0.5
  for (let i = 0; i < 11; i++) {
    const m = (l + h) / 2
    if (spline(m).getLengths(48).at(-1) < length) l = m
    else h = m
  }
  return spline((l + h) * 0.5)
}

// Dynamic indexed tube with parallel transported normals. Keep the GPU buffers
// alive across updates. No renderer, timer or integration state is required.
export function cable(root, material, r, length, side, body, extent) {
  const short = length < 200,
    n = short ? 76 : 192,
    edges = short ? 8 : 12
  const g = new T.BufferGeometry(),
    idx = []
  for (let i = 0; i < n; i++)
    for (let j = 0; j < edges; j++) {
      const a = i * edges + j,
        b = i * edges + ((j + 1) % edges)
      idx.push(a, b, a + edges, b, b + edges, a + edges)
    }
  g.setIndex(idx)
  function buffer(name) {
    const attr = new T.BufferAttribute(new Float32Array((n + 1) * edges * 3), 3)
    attr.setUsage(T.DynamicDrawUsage)
    g.setAttribute(name, attr)
    return attr
  }
  const pos = buffer('position'),
    norm = buffer('normal')
  mesh(root, g, material, 0, 0, 0, short ? 'Şase kablosu' : 'Ölçü kablosu')
  const path = Array.from({ length: n + 1 }, () => V())
  const U = V(),
    W = V(),
    t = V(),
    normal = V(),
    q = V(),
    worldToBody = new T.Matrix4()
  const localUp = V()
  // Inflate a local box for the jacket. For a penetrating point, slide up to
  // the first free surface along the world vertical (also works lying flat).
  function clear(p) {
    p.y = Math.max(p.y, floor(p, r))
    q.copy(p).applyMatrix4(worldToBody)
    let rise = Infinity
    for (let j = 0; j < 3; j++) {
      const low = extent[j] - r - 1,
        high = extent[j + 3] + r + 1
      const value = q.getComponent(j),
        delta = localUp.getComponent(j)
      if (value < low || value > high) return
      if (Math.abs(delta) > 1e-6) rise = Math.min(rise, ((delta > 0 ? high : low) - value) / delta)
    }
    p.y += rise
  }
  return (a, b, da, db) => {
    const right = V(1, 0, 0).transformDirection(body.matrixWorld)
    right.y = 0
    right.normalize()
    const curve = arch(a, b, da, db, length, side, short, r, right)
    worldToBody.copy(body.matrixWorld).invert()
    localUp.copy(up).transformDirection(worldToBody)
    for (let i = 0; i <= n; i++) {
      curve.getPoint(i / n, path[i])
      if (i !== 0 && i !== n) clear(path[i])
    }
    // Ease transitions at contacts with a short, one-sided smoothing pass.
    for (let j = 0; j < 48; j++)
      for (let i = 2; i < n - 1; i++) {
        path[i].y = Math.max(path[i].y, (path[i - 1].y + path[i + 1].y) * 0.5)
      }
    U.set(1, 0, 0)
    for (let i = 0; i <= n; i++) {
      t.subVectors(path[Math.min(n, i + 1)], path[Math.max(0, i - 1)]).normalize()
      if (Math.abs(U.dot(t)) > 0.999) U.set(0, 1, 0)
      W.crossVectors(t, U).normalize()
      U.crossVectors(W, t).normalize()
      for (let j = 0; j < edges; j++) {
        const angle = (j * 2 * Math.PI) / edges
        normal.copy(U).multiplyScalar(Math.cos(angle)).addScaledVector(W, Math.sin(angle))
        const k = i * edges + j
        norm.setXYZ(k, normal.x, normal.y, normal.z)
        q.copy(path[i]).addScaledVector(normal, r)
        pos.setXYZ(k, q.x, q.y, q.z)
      }
    }
    norm.needsUpdate = pos.needsUpdate = true
    g.computeBoundingSphere()
  }
}
