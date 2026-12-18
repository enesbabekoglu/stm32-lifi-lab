import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x,y,z)
export const UP = V(0,1,0)
export const PI = Math.PI
const cache = new Map()
export function shared(key, make) {
  if (!cache.has(key)) cache.set(key, make())
  return cache.get(key)
}

export function material(color, roughness = .45, metalness = 0) {
  return shared('mat'+JSON.stringify([color,roughness,metalness]), () =>
    new T.MeshStandardMaterial({color, roughness, metalness}))
}
export const tin = material(0xbdbdbd,.24,.91)
export const gold = material(0xe3ae51,.29,.8)

export function part(kind, pins, title, description, specs) {
  const root = new T.Group()
  root.name = title
  root.userData = {
    kind, pins: Object.entries(pins).map(([name, position]) => ({name,position:position.clone()})),
    info: { title, description, specs }
  }
  return root
}

export function frame(parent, origin, axis, front = false) {
  const g = new T.Group()
  g.position.copy(origin)
  const dir = axis.clone().setY(0).normalize()
  g.rotation.y = front ? Math.atan2(dir.x,dir.z) : Math.atan2(-dir.z,dir.x)
  g.name = parent.name + ' · gövde'
  parent.add(g)
  return g
}

export function mesh(g, name, geo, mat, x=0,y=0,z=0) {
  const m = new T.Mesh(geo, mat)
  m.name = name
  m.position.set(x,y,z)
  m.castShadow = !mat.transparent && !mat.transmission
  m.receiveShadow = true
  g.add(m)
  return m
}
export function block(w,h,d,r=0,segments=2) {
  return shared(['box',w,h,d,r,segments].join(), () =>
    r ? new RoundedBoxGeometry(w,h,d,segments,r) : new T.BoxGeometry(w,h,d))
}

export function lathe(profile,segments=64) {
  return shared('lathe'+segments+JSON.stringify(profile), () => {
    const geo = new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),segments)
    const {uv} = geo.attributes
    const ys = profile.map(p=>p[1])
    const lo = Math.min(...ys), h = Math.max(...ys)-lo
    for(let i=0;i<uv.count;i++) uv.setY(i,(ys[i%ys.length]-lo)/h)
    return geo
  })
}

export function combine(geos) {
  return mergeGeometries(geos.map(geo=>geo.index ? geo.toNonIndexed() : geo))
}

// Fillet bends without running a spline through long straight sections.
export function bends(points, radius=.55, steps=10) {
  const p = points.map(a=>V(...a)), path = [p[0]]
  for(let i=1;i<p.length-1;i++) {
    const v=p[i], a=p[i-1].clone().sub(v), b=p[i+1].clone().sub(v)
    const r=Math.min(radius,a.length()*.49,b.length()*.49)
    const curve=new T.QuadraticBezierCurve3(a.setLength(r).add(v),v,b.setLength(r).add(v))
    path.push(...curve.getPoints(steps))
  }
  path.push(p.at(-1))
  return path
}

// Sweep a rectangular lead along a 3-D path. Width can change at the stations
// (stamped shoulders). Keep each face separate for sharp corner reflections.
export function strip(path, width, depth, across=V(1,0,0)) {
  const pos=[], uv=[], indices=[]
  path.forEach((p,i)=>{
    const dir=path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(i-1,0)]).normalize()
    const normal=V().crossVectors(across,dir).normalize()
    const side=V().crossVectors(dir,normal).normalize()
    const w=(typeof width==='function'?width(p,i):width)/2
    const ring=[[-1,-1],[-1,1],[1,1],[1,-1]]
    for(let k=0;k<4;k++) {
      for(const j of [k,(k+1)%4]) {
        const [x,z]=ring[j]
        pos.push(...p.clone().addScaledVector(side,w*x).addScaledVector(normal,depth*z/2).toArray())
        uv.push(j/4,i/(path.length-1))
      }
      const a=i*8+k*2
      if(i) indices.push(a-8,a-7,a, a,a-7,a+1)
    }
  })
  const n=(path.length-1)*8
  indices.push(0,4,2,0,6,4,n,n+2,n+4,n,n+4,n+6)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export function wire(path,radius,segments=24) {
  const curve=new T.CurvePath()
  for(let i=1;i<path.length;i++) curve.add(new T.LineCurve3(path[i-1],path[i]))
  // TubeGeometry samples by arc length, so use the exact stations at the bends.
  curve.getPointAt = t=>path[Math.round(t*(path.length-1))]
  curve.getTangentAt = t=>{
    const i=Math.round(t*(path.length-1))
    return path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(i-1,0)]).normalize()
  }
  return new T.TubeGeometry(curve,path.length-1,radius,segments,false)
}

export function texture(key,w,h,draw) {
  return shared('canvas:'+key,()=>{
    if(typeof document==='undefined') return null
    const canvas=document.createElement('canvas')
    canvas.width=w
    canvas.height=h
    draw(canvas.getContext('2d'),w,h)
    const tex=new T.CanvasTexture(canvas)
    tex.colorSpace=T.SRGBColorSpace
    tex.anisotropy=16
    return tex
  })
}

export function marking(g,key,w,h,draw,x,y,z,top=false) {
  const resolution=w>40?4096:2048
  const map=texture(key,resolution,Math.round(resolution*h/w),draw)
  if(!map) return
  const mat=shared('ink:'+key,()=>new T.MeshStandardMaterial({
    map, transparent:true, depthWrite:false, roughness:.75, polygonOffset:true,polygonOffsetFactor:-1
  }))
  const plane=shared('plane'+[w,h],()=>new T.PlaneGeometry(w,h))
  const m=mesh(g,'Baskı',plane,mat,x,y,z)
  if(top) m.rotation.x=-PI/2
  m.raycast=()=>{}
  return m
}

export function lettering(lines,color='#bebcb7') {
  return (ctx,w,h)=>{
    ctx.fillStyle=color
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.font='bold '+Math.round(.81*h/lines.length)+'px monospace'
    lines.forEach((s,i)=>ctx.fillText(s,w/2,h*(i+.5)/lines.length,w*.97))
  }
}

// Fine tooling grain for injection-moulded epoxy.
export function mould() {
  return shared('mould',()=>{
    const map=texture('grain',192,192,(ctx,w,h)=>{
      const pixels=ctx.createImageData(w,h)
      let seed=25
      for(let i=0;i<pixels.data.length;i+=4) {
        seed=seed*16807%2147483647
        pixels.data.fill(145+seed%100,i,i+3)
        pixels.data[i+3]=255
      }
      ctx.putImageData(pixels,0,0)
    })
    if(map) {
      map.wrapS=map.wrapT=T.RepeatWrapping
      map.repeat.set(.22,.22)
    }
    return new T.MeshStandardMaterial({color:0x15151b,roughness:.51,bumpMap:map,bumpScale:.23})
  })
}
