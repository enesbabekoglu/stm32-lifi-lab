import * as T from 'three'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { V, PI, part, frame, shared, mesh, block, combine, bends, wire, lathe, material, tin,
  marking, lettering, texture } from './common.js'

function legs(f,span,pitch,bottom,polar=false,offset=0) {
  const geo=shared('radial'+[span,pitch,bottom,polar,offset],()=>combine([-1,1].map(s=>
    wire(bends([[s*span/2,s===1&&polar?-5:-6,0],[s*span/2,.3,0],
      [offset+s*pitch/2,bottom-.23,0],[offset+s*pitch/2,bottom+.47,0]],.44),.25))))
  mesh(f,'Kalaylı bacaklar',geo,tin)
}

function ceramicBody(disc) {
  if(!disc) return block(3.82,4.4,2.16,.78,6)
  const s=new T.Shape()
  s.moveTo(-1.11,-1.8)
  s.bezierCurveTo(-1.15,-.88,-1.59,-.82,-1.59,.15)
  s.bezierCurveTo(-1.59,2.31,1.59,2.31,1.59,.15)
  s.bezierCurveTo(1.59,-.82,1.15,-.88,1.11,-1.8)
  s.closePath()
  return toCreasedNormals(new T.ExtrudeGeometry(s,{depth:.82,bevelSize:.4,bevelThickness:.55,bevelSegments:8,curveSegments:24}).translate(0,0,-.41),.45)
}

// Elimizdeki parçaların fotoğraflarına göre: 104 hardal sarısı çok katmanlı (MLCC),
// 470 (47 pF) sarı disk, 102 kiremit turuncusu disk. Yazılar koyu.
const looks={
  '104':{disc:false,color:0xd08a18,ink:'#1d150c'},
  '470':{disc:true,color:0xe3ac1c,ink:'#7a4f08'},
  '47':{disc:true,color:0xe3ac1c,ink:'#7a4f08'},
  '102':{disc:true,color:0xb8542c,ink:'#140e0a'},
}
export function createCeramicCap({pins:[a,b],code='104',style='mlcc'}) {
  const look=looks[code]??{disc:style==='disc',color:style==='disc'?0xe78120:0x217bb4,ink:style==='disc'?'#69350e':'#ecf2ec'}
  const disc=look.disc
  style=disc?'disc':'mlcc'
  const value=({'47':'47 pF','470':'47 pF','102':'1 nF','104':'100 nF'})[code]??code
  const g=part('ceramic',{'1':a,'2':b},value+' seramik kondansatör',
    'Kutupsuzdur. 1 ve 2 numaralı bacaklar yer değiştirebilir.',
    [disc?'Disk':'Çok katmanlı seramik (MLCC)','Baskı '+code,'Ø0,5 mm bacak'])
  const span=a.distanceTo(b)
  const f=frame(g,a.clone().lerp(b,.5),b.clone().sub(a))
  legs(f,span,2.54,1.9)
  const enamel=shared('ceramic'+code+style,()=>new T.MeshPhysicalMaterial({
    color:look.color,roughness:.45,clearcoat:.22,clearcoatRoughness:.35
  }))
  mesh(f,'Seramik gövde',shared('body'+style,()=>ceramicBody(disc)),enamel,0,4.08)
  const ink=look.ink
  const print=marking(f,style+code,2.82,1.34,lettering([code],ink),0,4.2,disc?-.966:1.086)
  if(disc&&print) print.rotation.y=PI
  return g
}

function sleeve(uF,volts,d,h) {
  const key='sleeve'+[uF,volts,d,h]
  return shared(key,()=>{
    const map=texture(key,2048,Math.round(2048*h/(PI*d)),(ctx,w,H)=>{
      ctx.fillStyle='#111519'
      ctx.fillRect(0,0,w,H)
      ctx.fillStyle='#c5c7c5'
      ctx.fillRect(.16*w,0,.18*w,H)
      ctx.textAlign='center'
      ctx.textBaseline='middle'
      for(const t of [.16,.45,.74]) {
        ctx.beginPath()
        ctx.fillStyle='#242428'
        ctx.roundRect(w*.25-w*.04,H*t-H*.063,w*.08,H*.126,w*.035)
        ctx.fill()
        ctx.fillStyle='#f0efed'
        ctx.fillRect(.225*w,t*H-.009*H,.05*w,.018*H)
      }
      for(const at of [.52,.81,1.025,.025]) {
        ctx.save()
        ctx.translate(w*at,H*.456)
        ctx.rotate(-PI/2)
        ctx.fillStyle='#e3e3df'
        ctx.font='bold '+Math.round(H*.134)+'px Arial'
        ctx.fillText(uF+'µF '+volts+'V',0,0,H*.697)
        ctx.font=Math.floor(H*.083)+'px Arial'
        ctx.fillText('105°C',0,H*.138)
        ctx.restore()
      }
    })
    return new T.MeshPhysicalMaterial({map,roughness:.31,clearcoat:.42,clearcoatRoughness:.22})
  })
}

export function createElectrolytic({pins:{plus,minus},uF=10,volts=16,diameter=uF>=100?6.3:5,height=11}) {
  const g=part('electrolytic',{'+':plus,'−':minus},uF+' µF elektrolitik kondansatör',
    'Kutupludur. Gri şeridin yanındaki kısa bacak eksi (−), uzun bacak artıdır (+).',
    [volts+' V','Ø'+String(diameter).replace('.',',')+' × '+height+' mm'])
  const f=frame(g,plus.clone().lerp(minus,.5),minus.clone().sub(plus))
  const r=diameter/2, h=height
  // Fan the small radial can away from the adjacent ground connector and upright resistors.
  const offset=diameter===5?4.85:0, base=offset?3.8:1.05
  legs(f,plus.distanceTo(minus),diameter===5?2:2.5,base,true,offset)
  const profile=[[r-.53,0],[r-.24,0],[r-.1,.035],[r-.025,.11],[r,.23],[r,.69],
    [r-.03,.83],[r-.16,.97],[r-.21,1.14],[r-.17,1.3],[r-.055,1.45],[r,1.62],
    [r,h-.32],[r-.02,h-.18],[r-.085,h-.075],[r-.19,h-.014],[r-.31,h],[r-.51,h],[r-.54,h-.14]]
  mesh(f,'Kılıf · eksi şeridi',lathe(profile,96),sleeve(uF,volts,diameter,h),offset,base)
  mesh(f,'Kauçuk tıpa',lathe([[0,0],[r-.46,0],[r-.46,.32],[0,.32]]),material(0x333233,.78),offset,base+.04)
  const top=base+h-.11
  mesh(f,'Alüminyum kapak',lathe([[0,-.19],[r-.35,-.19],[r-.35,0],[0,0]],96),material(0xc2c2c0,.33,.83),offset,top)
  const vent=shared('vent'+r,()=>combine([-1,1].map(s=>
    block((r-.73)*2,.07,.081,.026).clone().rotateY(s*PI/4))))
  mesh(f,'Basınç tahliye çentiği',vent,material(0x797875,.44,.7),offset,top-.019)
  return g
}
