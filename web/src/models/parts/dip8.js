import * as T from 'three'
import { V, PI, part, frame, shared, mesh, combine, strip, bends, material, tin, mould, marking, lathe } from './common.js'

const labels=['OUTA','INA−','INA+','VSS','INB+','INB−','OUTB','VDD']
function body() {
  const shape=new T.Shape()
  const x=4.515,z=3.055
  shape.moveTo(-x,-z)
  shape.lineTo(x,-z)
  shape.lineTo(x,z)
  shape.lineTo(-x,z)
  shape.lineTo(-x,.94)
  shape.absarc(-x,0,.94,PI/2,-PI/2,true)
  shape.closePath()
  return new T.ExtrudeGeometry(shape,{depth:3.02,bevelThickness:.14,bevelSize:.12,
    bevelSegments:3,curveSegments:24}).rotateX(-PI/2)
}

function leads() {
  const pins=[]
  for(const s of [-1,1]) for(let i=0;i<4;i++) {
    const x=(i-1.5)*2.54, z=s*3.81
    const path=bends([[x,2.18,s*2.99],[x,2.18,z],[x,.66,z]],.38)
    path.push(V(x,.50,z),V(x,.42,z),V(x,.32,z),V(x,-3.1,z),V(x,-3.3,z))
    pins.push(strip(path,p=>p.y< -3.15?.29:p.y<=.42?.46:1.52,.25))
  }
  return combine(pins)
}

function print(lines) {
  return (ctx,w,h)=>{
    ctx.scale(w/800,h/500)
    ctx.fillStyle='#939496'
    ctx.font='bold 114px monospace'
    ctx.fillText(lines[0],241,133,536)
    ctx.font='92px monospace'
    lines.slice(1).forEach((s,i)=>ctx.fillText(s,245,236+102*i,508))
    ctx.beginPath()
    ctx.arc(137,105,68,0,2*PI)
    ctx.fill()
    ctx.strokeStyle='#15151b'
    ctx.lineWidth=21
    ctx.beginPath()
    ctx.moveTo(65,152)
    ctx.lineTo(98,76)
    ctx.lineTo(122,131)
    ctx.lineTo(152,76)
    ctx.lineTo(184,156)
    ctx.stroke()
  }
}
export function createDIP8({pin1,toward=V(1,0,0),marking:lines=['MCP6022','I/P','2547','e3']}) {
  const x=toward.clone().setY(0).normalize(), z=V(-x.z,0,x.x)
  const centre=pin1.clone().addScaledVector(x,3.81).addScaledVector(z,-3.81)
  const pins={}
  labels.forEach((label,i)=>{
    pins[(i+1)+' '+label]=pin1.clone().addScaledVector(x,(i<4?i:7-i)*2.54).addScaledVector(z,i<4?0:-7.62)
  })
  const alt=lines[0].includes('6002')
  const g=part('dip8',pins,lines[0]+' · çift işlemsel yükselteç',
    'B kanalı fotodiyot akımını gerilime çevirir. A kanalı sinyali yükseltir. Çentik ve nokta 1 numaralı bacağı gösterir. MCP6002-I/P aynı bacak dizilimine sahiptir.',
    ['Sekiz bacaklı kılıf (PDIP-8)',alt?'1 MHz · 1,8–6 V':'10 MHz · 2,5–5,5 V'])
  const f=frame(g,centre,x)
  mesh(f,'Çentikli PDIP-8',shared('dip',body),mould(),0,.72)
  mesh(f,'Sekiz bacak',shared('dip-legs',leads),tin)
  mesh(f,'1 numaralı bacak işareti',lathe([[0,-.08],[.48,-.08],[.47,0],[.4,.027],[.34,.006],[0,.003]]),
    material(0x101115,.64),-3.45,3.883,1.97)
  marking(f,'dip'+lines,8.3,5.21,print(lines),0,3.889,0,true)
  return g
}
