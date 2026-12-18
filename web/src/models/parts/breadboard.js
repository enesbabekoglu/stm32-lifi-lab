import * as T from 'three'
import { V, part, shared, block, material, mesh, strip, combine, marking } from './common.js'

export const BB = Object.freeze({
  length:84, width:54.3, height:8.5, pitch:2.54, columns:30, rows:'abcdefghij',
  railPositions:Object.freeze(Array.from({length:25},(_,i)=>1.5+i+Math.floor(i/5)))
})
export function holePos(col,row) {
  const i=BB.rows.indexOf(row)
  if(!Number.isInteger(col)||col<1||col>30||i<0||row.length!==1) throw new RangeError('Geçersiz delik '+col+row)
  return V((col-15.5)*BB.pitch,0,(i<5?5.5-i:3.5-i)*BB.pitch)
}
export function railPos(side,line,p) {
  if(!['front','back'].includes(side)||!['inner','outer'].includes(line)||!BB.railPositions.includes(p))
    throw new RangeError('Geçersiz güç hattı '+[side,line,p])
  return V((p-15.5)*BB.pitch,0,(line==='inner'?20.57:23.11)*(side==='front'?1:-1))
}

// The square funnel, bore and dark floor are continuous. Rings carry baked
// occlusion down to the stop, independent of the scene shadow-map resolution.
function socket() {
  const geo=new T.BufferGeometry(), pos=[], col=[], index=[]
  const rings=[[1.27,0,1],[.835,0,1],[.683,-.022,.91],[.52,-.29,.38],
    [.50,-.4,.21],[.50,-1.05,.025],[.50,-2.4,.006],[.50,-6.55,.004]]
  rings.forEach(([r,y,c],i)=>{
    for(const [x,z] of [[-r,-r],[r,-r],[r,r],[-r,r]]) {
      pos.push(x,y,z)
      col.push(c,c,c)
    }
    if(i) for(let j=0;j<4;j++) {
      const a=4*i+j, b=4*i+(j+1)%4
      index.push(a-4,a,b-4,b-4,a,b)
    }
  })
  const n=4*(rings.length-1)
  index.push(n,n+2,n+1,n,n+3,n+2)
  geo.setIndex(index)
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
  geo.computeVertexNormals()
  return geo
}

function clips() {
  return combine([-1,1].map(s=>strip([
    V(s*.48,-1.05,0),V(s*.38,-1.19,0),V(s*.34,-1.44,0),
    V(s*.32,-2.1,0),V(s*.44,-4.4,0)
  ],.81,.09,V(0,0,1))))
}

const abs=material(0xe9e9e3,.39)
function panel(zMin,zMax,centres) {
  const radius=.28, y=-7.8, mid=(zMin+zMax)/2
  const shell=block(84,-y,zMax-zMin,radius,3).clone().translate(0,y/2,mid)
  // Remove the planar lid from the rounded shell. Tile the exposed area
  // with solid margins, rail group spacers and the instanced sockets.
  const p=shell.attributes.position, keep=[]
  for(let i=0;i<p.count;i+=3) {
    if([0,1,2].some(j=>p.getY(i+j)<-.0001)) keep.push(i,i+1,i+2)
  }
  shell.setIndex(keep)
  const surfaces=[shell], edge=42-radius
  function fill(l,r,b,t) {
    if(r-l>1e-4 && t-b>1e-4)
      surfaces.push(new T.PlaneGeometry(r-l,t-b).rotateX(-Math.PI/2).translate((r+l)/2,0,(t+b)/2))
  }
  const rows=[...new Set(centres.map(p=>p.z))].sort((a,b)=>a-b)
  let z=zMin+radius
  for(const row of rows) {
    fill(-edge,edge,z,row-1.27)
    let x=-edge
    for(const c of centres.filter(p=>p.z===row).sort((a,b)=>a.x-b.x)) {
      fill(x,c.x-1.27,row-1.27,row+1.27)
      x=c.x+1.27
    }
    fill(x,edge,row-1.27,row+1.27)
    z=row+1.27
  }
  fill(-edge,edge,z,zMax-radius)
  return combine(surfaces)
}

function print(ctx,w,h) {
  ctx.scale(w/84,h/54.3)
  ctx.translate(42,27.15)
  ctx.fillStyle='#33332f'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.font='bold 1.49px Arial, sans-serif'
  for(const x of [-39.52,39.52]) for(const row of BB.rows)
    ctx.fillText(row,x,holePos(1,row).z)
  for(const z of [-16.42,16.42]) for(let c=1;c<=30;c++) {
    ctx.font=(c===1||c%5===0?'bold 1.44':'1.28')+'px Arial, sans-serif'
    ctx.fillText(c,holePos(c,'a').x,z,c===1||c%5===0?2.27:1.78)
  }
  for(const s of [-1,1]) {
    for(const positive of [true,false]) {
      const outer=(s>0)===positive
      ctx.fillStyle=positive?'#bd101b':'#086994'
      const z=s*(outer?25.06:18.69)
      ctx.fillRect(-36.7,z-.24,73.4,.48)
      for(const x of [-39.55,39.55]) {
        const y=s*(outer?23.93:19.97)
        ctx.fillRect(x-.85,y-.23,1.7,.46)
        if(positive) ctx.fillRect(x-.23,y-.85,.46,1.7)
      }
    }
  }
}

function tabs() {
  const shape=new T.Shape()
  shape.moveTo(-1.12,0)
  shape.lineTo(-1.58,1.26)
  shape.lineTo(1.58,1.26)
  shape.lineTo(1.12,0)
  shape.closePath()
  const tab=new T.ExtrudeGeometry(shape,{depth:5.68,bevelThickness:.08,bevelSize:.06,bevelSegments:2})
  tab.rotateX(Math.PI/2)
  return combine([
    ...[-26,0,26].map(x=>tab.clone().translate(x,-1.65,27.04)),
    ...[-11,11].map(z=>tab.clone().rotateY(Math.PI/2).translate(41.9,-1.65,z))
  ])
}

export function createBreadboard400(opts={}) {
  const holes={}, panels=[]
  for(const s of [-1,1]) {
    const terminals=[], rails=[], side=s>0?'front':'back'
    for(const row of s>0?'abcde':'fghij') for(let c=1;c<=30;c++) {
      const p=holePos(c,row)
      holes[c+row]=p
      terminals.push(p)
    }
    for(const line of ['inner','outer']) for(const x of BB.railPositions) {
      const p=railPos(side,line,x)
      holes[(s===1?'F':'B')+((line==='outer')===(s===1)?'+':'-GND')+'@'+x]=p
      rails.push(p)
    }
    panels.push([s>0?1.72:-17.78,s>0?17.78:-1.72,terminals],
      [s>0?17.86:-27.15,s>0?27.15:-17.86,rails])
  }
  const g=part('breadboard',holes,'400 delikli deney tahtası',
    'Aynı sütundaki a–e ve f–j delikleri iki ayrı metal şeride bağlıdır. Her güç hattı kendi boyunca kesintisizdir.',
    ['84 × 54,3 × 8,5 mm','2,54 mm adım','Kırmızı +, mavi GND','Orta kanalın iki yanındaki delikler arası 7,62 mm'])
  if(opts.ref) g.userData.ref=opts.ref
  mesh(g,'ABS gövde',shared('panels',()=>combine([...panels.map(p=>panel(...p)),tabs()])),abs)
  mesh(g,'Orta kanal',block(83.82,5.1,3.48,.15),material(0xb4b3ac,.53),0,-5.25)
  mesh(g,'Yapışkanlı taban',block(83.5,.7,53.8,.18),material(0xd8d3c2,.85),0,-8.15)
  const coords=Object.values(holes)
  for(const [name,geo,mat] of [
    ['Delikler',shared('socket',socket),shared('abs:ao',()=>Object.assign(abs.clone(),{vertexColors:true}))],
    ['Nikel kaplı kontaklar',shared('clips',clips),material(0x645f58,.4,.78)]
  ]) {
    const grid=new T.InstancedMesh(geo,mat,400)
    const matrix=new T.Matrix4()
    coords.forEach((p,i)=>grid.setMatrixAt(i,matrix.makeTranslation(p)))
    grid.name=name
    grid.receiveShadow=true
    g.add(grid)
  }
  marking(g,'BB400',84,54.3,print,0,.005,0,true)
  return g
}
