import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { left, length, width, pitch, row, swd } from './layout.js'
import { pcbPrint, markPrint, laminate } from './print.js'

export function finish(name, color, metalness = 0, roughness = 0.5, props = {}) {
  return new T.MeshStandardMaterial({ name, color, metalness, roughness, ...props })
}
export const metal = finish('Tin',0xc4c1b7,0.92,0.238)
export const solder = finish('Solder',0xa7a49e,0.87,0.32)
export const gold = finish('Gold',0xf3d59c,0.77,0.31)
export const copper = finish('ENIG',0xdcae54,0.8,0.37)
export const black = finish('Moulding',0x202025,0.025,0.49)
export const resin = finish('Epoxy',0x232328,0.06,0.63)
export const white = finish('Ceramic',0xece9e2)
const cap = finish('MLCC',0xb0997a,0.14,0.42)
const marks = new Map()

// Batch within each clickable part. Repeated shapes share one instanced draw,
// and the remaining details share a single merged mesh per finish.
export class Batch {
  constructor(group) {
    this.group = group
    this.items = new Map()
  }
  add(geometry, mat, x = 0, y = 0, z = 0, spin = 0) {
    if (!this.items.has(mat)) this.items.set(mat, new Map())
    const shapes = this.items.get(mat)
    if (!shapes.has(geometry)) shapes.set(geometry, [])
    shapes.get(geometry).push(new T.Matrix4().makeRotationY(spin).setPosition(x,y,z))
  }
  box(mat,x,y,z,w,h,d,r = 0,spin = 0) {
    this.add(brick(w,h,d,r),mat,x,y,z,spin)
  }
  stamp(mat,x,y,z,w,d,spin = 0) {
    this.add(flat(w,d),mat,x,y,z,spin)
  }
  end() {
    const attach = (m,mat) => {
      m.name = this.group.name + ' · ' + mat.name
      // The mask already includes the contact shadows of the SMD pads.
      m.castShadow = [black,resin,gold,white,cap].includes(mat) || mat.name === 'Steel' || mat.name === 'Tantalum'
      m.receiveShadow = true
      this.group.add(m)
    }
    for (const [mat, shapes] of this.items) {
      const singles = []
      for (const [shape, transforms] of shapes) {
        if (transforms.length >= 4) {
          const m = new T.InstancedMesh(shape, mat, transforms.length)
          transforms.forEach((matrix,i) => m.setMatrixAt(i,matrix))
          attach(m,mat)
        } else {
          for (const matrix of transforms) {
            const g = shape.index ? shape.toNonIndexed() : shape.clone()
            singles.push(g.applyMatrix4(matrix))
          }
        }
      }
      if (singles.length) attach(new T.Mesh(mergeGeometries(singles),mat),mat)
    }
  }
}

const cache = new Map()
function shared(key, create) {
  if (!cache.has(key)) cache.set(key,create())
  return cache.get(key)
}
function brick(w,h,d,r) {
  return shared([w,h,d,r].join('/'),() => r ? new RoundedBoxGeometry(w,h,d,1,r) : new T.BoxGeometry(w,h,d))
}
function flat(w,d) {
  return shared('plane'+w+'/'+d,() => new T.PlaneGeometry(w,d).rotateX(-Math.PI/2))
}

export function profile(points, thickness, bevel = 0) {
  const shape = new T.Shape(points.map(([x,y]) => new T.Vector2(x,y)))
  return new T.ExtrudeGeometry(shape, {
    depth: thickness, bevelEnabled: !!bevel, bevelSegments: 2, bevelSize: bevel, bevelThickness: bevel,
  }).translate(0,0,-thickness/2)
}

export function pcb(group) {
  const outline = new T.Shape()
  const x0 = left, x1 = left+length, z = width/2, r = 0.41
  outline.moveTo(x0+r,-z)
  outline.lineTo(x1-r,-z)
  outline.quadraticCurveTo(x1,-z,x1,-z+r)
  outline.lineTo(x1,z-r)
  outline.quadraticCurveTo(x1,z,x1-r,z)
  outline.lineTo(x0+r,z)
  outline.quadraticCurveTo(x0,z,x0,z-r)
  outline.lineTo(x0,-z+r)
  outline.quadraticCurveTo(x0,-z,x0+r,-z)

  const plating = new Batch(group)
  const pad = new T.RingGeometry(0.482,0.847,32).rotateX(-Math.PI/2)
  const square = new T.Shape()
  square.moveTo(-0.84,-0.84)
  square.lineTo(-0.84,0.84)
  square.lineTo(0.84,0.84)
  square.lineTo(0.84,-0.84)
  square.closePath()
  square.holes.push(new T.Path().absarc(0,0,0.482,0,2*Math.PI))
  const first = new T.ShapeGeometry(square,16).rotateX(-Math.PI/2)
  const firstBottom = first.clone().rotateX(Math.PI)
  const padBottom = pad.clone().rotateX(Math.PI)
  const bore = new T.CylinderGeometry(0.484,0.484,1.62,32,1,true).scale(-1,1,1)
  bore.attributes.normal.array.forEach((n,i,arr) => { arr[i] = -n })
  const drill = (x,z,isFirst) => {
    outline.holes.push(new T.Path().absarc(x,-z,0.49,0,2*Math.PI))
    plating.add(bore,copper,x,3.3,z)
    plating.add(isFirst ? first : pad,copper,x,4.112,z)
    plating.add(isFirst ? firstBottom : padBottom,copper,x,2.488,z)
  }
  for (const s of [-1,1]) for (let i=0;i<15;i++) drill(i*pitch,s*row,i===0)
  swd.forEach(([x,z],i) => drill(x,z,i===0))
  plating.end()
  const substrate = new T.ExtrudeGeometry(outline, {
    depth:1.6, bevelEnabled:false, curveSegments:16,
  }).rotateX(-Math.PI/2).translate(0,2.5,0)
  const { position:p, uv } = substrate.attributes
  const sides = substrate.groups[1]
  const half = sides.start/2
  substrate.clearGroups()
  substrate.addGroup(0,half,0)
  substrate.addGroup(half,half,1)
  substrate.addGroup(sides.start,sides.count,2)
  for (let i=0;i<p.count;i++) {
    const face = p.getY(i)>3 ? 1 : -1
    uv.setXY(i,(p.getX(i)-left)/length,0.5-face*p.getZ(i)/width)
  }
  for (let i=sides.start;i<p.count;i++) {
    uv.setXY(i,(p.getX(i)+p.getZ(i))/6.4,(p.getY(i)-2.5)/1.6)
  }
  const edge = laminate()
  edge.wrapS = T.RepeatWrapping
  const pcb = new T.Mesh(substrate,[
    finish('Alt yüz',0xffffff,0,0.42,{ map:pcbPrint(true) }),
    finish('Üst yüz',0xffffff,0,0.42,{ map:pcbPrint(false) }),
    finish('FR4',0xffffff,0.09,0.68,{map:edge}),
  ])
  pcb.castShadow = pcb.receiveShadow = true
  pcb.name = 'MB1180'
  group.add(pcb)
}

// One continuous tapered post, from the breadboard contact to the short top tip.
function post() {
  const vertices = []
  const sections = [[-6,0.155],[-5.58,0.32],[6.75,0.32],[7.1,0.16]].map(([y,r]) => {
    const a = r*0.81
    return [[-a,-r],[a,-r],[r,-a],[r,a],[a,r],[-a,r],[-r,a],[-r,-a]].map(([x,z]) => [x,y,z])
  })
  for (let n=0;n<3;n++) {
    const lo = sections[n], hi = sections[n+1]
    for (let i=0;i<8;i++) {
      const j = (i+1)%8
      vertices.push(...lo[i],...hi[i],...hi[j], ...lo[i],...hi[j],...lo[j])
    }
  }
  for (let i=1;i<7;i++) {
    const a = sections[0], b = sections[3]
    vertices.push(...a[0],...a[i],...a[i+1], ...b[0],...b[i+1],...b[i])
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.computeVertexNormals()
  return g
}

export function header(group) {
  const batch = new Batch(group)
  const plastic = profile([[-0.86,-1.19],[0.86,-1.19],[1.23,-0.82],[1.23,0.82],
    [0.86,1.19],[-0.86,1.19],[-1.23,0.82],[-1.23,-0.82]],2.42,0.04).rotateX(Math.PI/2)
  const lead = post()
  const fillet = new T.LatheGeometry([[0.307,0.55],[0.437,0.31],[0.52,0.19],
    [0.68,0.105],[0.786,0.068],[0.805,0.008]].reverse().map(([r,y]) => new T.Vector2(r,y)),24)
  for (let i=0;i<15;i++) {
    const x = pitch*i
    batch.add(plastic,black,x,1.25)
    batch.add(lead,gold,x)
    batch.add(fillet,solder,x,4.11)
  }
  batch.end()
}

export function passives(batch,parts) {
  for (const [x,z,ref,rot,small,code] of parts) {
    const a = rot ? Math.PI/2 : 0, l = small ? 1 : 1.6, d = l/2
    const ceramic = ref[0] === 'C'
    const h = ceramic ? l*0.47 : l*0.27
    const open = ref.startsWith('SB') && !code
    for (const s of [-1,1]) {
      const dx = rot ? 0 : s, dz = rot ? s : 0
      batch.box(solder,x+dx*d,0.059,z+dz*d,l*0.46,0.118,l*0.61,0.04,a)
      if (open) continue
      batch.box(metal,x+dx*l*0.39,0.08+h/2,z+dz*l*0.39,l*0.24,h,l*0.514,0.05,a)
    }
    if (open) continue
    batch.box(ceramic ? cap : resin,x,0.08+h/2,z,l*0.64,h*0.96,l*0.49,0.04,a)
    if (code) {
      if (!marks.has(code)) marks.set(code,finish(code,0xffffff,0,0.7,{ map:markPrint(code), transparent:true, depthWrite:false }))
      batch.stamp(marks.get(code),x,0.08+h,z,0.87,0.58,a)
    }
  }
}
