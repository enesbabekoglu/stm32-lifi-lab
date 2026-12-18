import * as T from 'three'
import { V, PI, frame, mesh, part, shared, bends, strip, combine, tin, mould, marking, lettering } from './common.js'

function body() {
  const shape=new T.Shape()
  const cut=Math.asin(1.20/2.31)
  shape.absarc(0,0,2.31,-cut,PI+cut,false)
  shape.closePath()
  return new T.ExtrudeGeometry(shape,{depth:4.57,bevelThickness:.125,bevelSize:.1,
    bevelSegments:4,curveSegments:40}).rotateX(-PI/2)
}

export function createTO92({pins:{E,B,C},face=V(0,0,1),marking:lines=['2N2222A']}) {
  const g=part('to92',{E,B,C},'2N2222A · NPN transistör',
    'Kızılötesi LED akımını anahtarlar. Düz yüzden soldan sağa emetör (E), taban (B), kolektör (C). Üreticiye göre sıra değişebilir. Diyot testiyle doğrulayın.',
    ['Kılıf (TO-92)','Kolektör akımı en çok 600 mA','Doyum gerilimi ≤ 0,3 V (150/15 mA)'])
  const f=frame(g,B,face,true)
  const points=[E,B,C].map(p=>p.clone().sub(B).applyQuaternion(f.quaternion.clone().invert()))
  mesh(f,'Düz yüzlü TO-92',shared('TO92',body),mould(),0,5.73,-.12)
  const leads=shared('TO92-legs'+points.map(p=>p.toArray()),()=>combine(points.map(({x,z},i)=>{
    const u=(i-1)*1.27
    return strip(bends([[x,-6,z],[x,.77,z],[u,3.72,0],[u,5.92,0]],.47),.46,.45)
  })))
  mesh(f,'E · B · C',leads,tin)
  marking(f,'to92'+lines,3.39,Math.min(lines.length*1.01,3.7),lettering(lines,'#a6a6a1'),0,8.28,1.187)
  return g
}
