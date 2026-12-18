import * as T from 'three'
import { V, part, frame, shared, material, block, mesh, combine, lathe, gold } from './common.js'

function housing() {
  const sections=[]
  function piece(w,h,d,x,y,z) {
    sections.push(block(w,h,d,.055).clone().translate(x,y,z))
  }
  // The stamped latch is visible through the open front of the shell.
  piece(2.54,13.66,2.04,0,6.83,-.25)
  piece(2.54,3.9,.56,0,1.95,.99)
  piece(2.54,6.96,.56,0,10.18,.99)
  for(const s of [-1,1]) piece(.61,2.91,.56,s*.965,5.3,.99)
  const collar=lathe([[.68,13.57],[1.07,13.57],[1.07,13.84],[1.02,13.95],
    [.97,14],[.77,14],[.69,13.95],[.68,13.57]],40)
  sections.push(collar)
  return combine(sections)
}

function connector(root,point) {
  const f=frame(root,point,V(1,0,0))
  const plastic=material(0x19191b,.41)
  mesh(f,'Dupont · 2,54 mm',shared('housing',housing),plastic,0,.012)
  mesh(f,'Kilit dili',block(1.12,2.36,.28,.065),material(0x28282b,.33),0,5.28,.98).rotation.x=.135
  const contacts=shared('dupont-pin',()=>combine([
    block(.64,6.12,.64,.045).clone().translate(0,-3.02,0),
    block(1.35,3,.14,.03).clone().translate(0,5.32,.8)
  ]))
  mesh(f,'Altın kaplamalı erkek pim',contacts,gold)
}

// Each half rises out of the collar, rolls over a shoulder and droops
// towards the turn. Keep the spare length beside short spans, not above them.
function curve(span,reach,lift) {
  const top=14+lift
  const path=new T.CurvePath()
  const flare=Math.max(0,5-span*.24)
  const mid=V(span*.5,top-2.6,reach)
  const start=V(0,13.8,0), end=V(span,13.8,0)
  const shoulder=V(Math.max(0,span-19)*.34-flare,top,reach*.45)
  const tangent=V(Math.max(0,span*.155-1.8),0,reach*.24)
  const turn=V(span*.27+flare,0,0)
  const mirror=v=>V(span-v.x,v.y,v.z)
  const rise=V(0,top-1,0)
  const before=shoulder.clone().sub(tangent), after=shoulder.clone().add(tangent)
  const corner=mid.clone().sub(turn)
  path.add(new T.CubicBezierCurve3(start,rise,before,shoulder))
  path.add(new T.CubicBezierCurve3(shoulder,after,corner,mid))
  path.add(new T.CubicBezierCurve3(mid,mirror(corner),mirror(after),mirror(shoulder)))
  path.add(new T.CubicBezierCurve3(mirror(shoulder),mirror(before),mirror(rise),end))
  return path
}

function loop(span,lean,lift) {
  // A nominal 100 mm jumper includes two 14 mm shells and two 6 mm pins.
  // Lengthen the lateral loop until the exposed jacket fills the remaining
  // 60 mm. For user-relocated ends farther apart, allow a longer jumper.
  let low=3, high=32
  for(let i=0;i<9;i++) {
    const reach=(low+high)/2
    if(curve(span,reach,lift).getLength()<60) low=reach
    else high=reach
  }
  return new T.TubeGeometry(curve(span,lean*high,lift),128,.603,32)
}

export function createJumper({from,to,color,lean=1,lift=6}) {
  const g=part('jumper',{'1':from,'2':to},'Erkek-erkek Dupont jumper kablo',
    'İki erkek uç, belirtilen delikler arasında elektrik bağlantısı kurar.',
    ['10–20 cm','14 × 2,54 × 2,54 mm gövde','0,64 mm kare pim'])
  connector(g,from)
  connector(g,to)
  const f=frame(g,from,to.clone().sub(from))
  const span=from.distanceTo(to)
  const cable=shared('arc'+[span,lean,lift],()=>loop(span,lean,lift))
  mesh(f,'Çok telli kablo',cable,material(color,.37))
  return g
}
