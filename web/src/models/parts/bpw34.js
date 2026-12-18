import * as T from 'three'
import { V, PI, part, frame, shared, mesh, block, lathe, material, strip, bends, combine, tin, gold } from './common.js'

export function createBPW34({pins:{anode,cathode},face=V(-1,0,0),shroud=true}) {
  const g=part('bpw34',{anode,cathode},'BPW34 · PIN fotodiyot',
    'Işığı akıma çevirir. Çıkıntılı bacak katot (−), diğer bacak anottur (+). Alıcıda ters kutuplanır.',
    ['7,5 mm² etkin alan','430–1100 nm','940 nm’de 0,6–0,67 A/W','±65°'])
  const f=frame(g,anode.clone().lerp(cathode,.5),face,true)
  const y=4.8
  const p=anode.clone().sub(f.position).applyQuaternion(f.quaternion.clone().invert())
  const legs=shared('BPW-legs'+p.toArray(),()=>combine([1,-1].map(s=>{
    const x=2.55*s
    const path=bends([[s*p.x,-5.5,s*p.z],[s*p.x,-4.4,s*p.z],[s*p.x,-4.22,s*p.z],
      [s*p.x,.46,s*p.z],[x,y-1.04,0],[x,y,0],[s*1.66,y,0]],.32)
    return strip(path,v=>v.y< -4.31?.35:.70,.3,V(0,0,1))
  })))
  mesh(f,'Şerit bacaklar',legs,tin)
  mesh(f,'Katot işareti',block(.32,.49,1.17,.036),tin,-2.55,y-.7,.20)
  const resin=shared('clear',()=>new T.MeshPhysicalMaterial({
    transmission:.932,roughness:.10,thickness:.32,ior:1.49,color:0xf4f3ed,clearcoat:.36,envMapIntensity:.67
  }))
  mesh(f,'Şeffaf gövde',block(4.50,4,2.54,.25,5),resin,0,y,-.33)
  mesh(f,'Pencere',block(4.65,4.3,.70,.19,5),resin,0,y,1.25)
  mesh(f,'Yonga taşıyıcı',block(3.30,3.36,.36,.095),tin,-.25,y,.14)
  mesh(f,'Silikon yonga',block(3,3,.21,.035),material(0x38405c,.33,.26),-.25,y,.43)
  mesh(f,'Işığa duyarlı alan',block(2.74,2.74,.014),material(0x445272,.28,.34),-.25,y,.54)
  mesh(f,'Anot bağlantısı',block(.35,2.86,.35,.04),tin,1.75,y,.16)
  mesh(f,'Bağ pedi',block(.19,.19,.025),gold,.93,y,.56)
  const wire=shared('bpw-bond',()=>new T.TubeGeometry(new T.CubicBezierCurve3(
    V(.93,0,.57),V(1.19,.15,1.15),V(1.65,.42,.72),V(1.75,.53,.32)),32,.023,10))
  mesh(f,'Altın bağ teli',wire,gold,0,y,0)
  if(shroud) {
    const tube=lathe([[2.91,0],[3.18,0],[3.23,.07],[3.23,24.93],[3.18,25],[2.94,25],[2.9,24.95],[2.91,0]],96)
    mesh(f,'Işık siperi',tube,material(0x151417,.65),0,y,1.39).rotation.x=PI/2
  }
  return g
}
