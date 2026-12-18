import * as T from 'three'
import { V, PI, frame, part, shared, mesh, block, strip, bends, lathe, combine, tin, gold, texture } from './common.js'

function lens(variant) {
  const profile=[[0,0],[2.8,0],[2.88,.027],[2.9,.09],[2.9,.90],[2.86,.99],[2.5,1],[2.5,6.20]]
  for(let i=1;i<=36;i++) {
    const a=i*PI/72
    profile.push([2.5*Math.cos(a),6.2+2.5*Math.sin(a)])
  }
  const geo=lathe(profile,96).clone().rotateX(PI/2)
  if(variant==='IR333') {
    const p=geo.attributes.position
    for(let i=0;i<p.count;i++) p.setX(i,Math.max(-2.51,p.getX(i)))
    geo.computeVertexNormals()
  }
  return geo
}

function glow() {
  const map=texture('IR',256,256,ctx=>{
    const fade=ctx.createRadialGradient(128,128,0,128,128,128)
    fade.addColorStop(0,'#fff')
    fade.addColorStop(.12,'#ffeaffcc')
    fade.addColorStop(.36,'#dcbcff58')
    fade.addColorStop(1,'#b784ff00')
    ctx.fillStyle=fade
    ctx.fillRect(0,0,256,256)
  })
  // Include the die halo in the opaque scene sampled by the transmissive
  // lens. Board decals behind the lens must still obey its depth buffer.
  const sprite=new T.Sprite(new T.SpriteMaterial({map,blending:T.AdditiveBlending,depthWrite:false,transparent:false}))
  sprite.renderOrder=1
  sprite.name='IR kamera parıltısı'
  sprite.scale.set(8,8,1)
  sprite.raycast=()=>{}
  return sprite
}

export function createIRLed({pins:{anode,cathode},aim=V(1,0,0),variant='TSAL6200'}) {
  const g=part('irLed',{anode,cathode},variant+' · kızılötesi LED',
    '940 nm ışıkla veri gönderir. Uzun bacak anot (+), kısa bacak katottur (−). Işık çıplak gözle görünmez.',
    ['Ø5 mm',...(variant==='TSAL6200'?['100 mA sürekli akım','1,35 V @ 100 mA','±17° · 15 ns']:[])])
  const f=frame(g,anode.clone().lerp(cathode,.5),aim,true)
  const axis=4.8, base=3.05
  const local=anode.clone().sub(f.position).applyQuaternion(f.quaternion.clone().invert())
  const leads=shared('LED-leads'+local.toArray(),()=>combine([1,-1].map(s=>{
    const p=local.clone().multiplyScalar(s), x=1.27*s
    const path=bends([[p.x,s===1?-6.3:-5.2,p.z],[p.x,.89,p.z],[x,3.65,0],
      [x,axis,0],[x,axis,base+1.8],[s*(s===1?1.45:.62),axis,base+3.14]],.72)
    return strip(path,p=>p.z>base+.35?.78:.5,.50)
  })))
  mesh(f,'Anot ve katot',leads,tin)
  const epoxy=shared('epoxy'+variant,()=>new T.MeshPhysicalMaterial({
    color:variant==='TSAL6200'?0x92afcc:0xecf5ff,transmission:.94,thickness:1.35,
    ior:1.48,roughness:.085,clearcoat:.45,clearcoatRoughness:.1,envMapIntensity:.73
  }))
  mesh(f,'Epoksi mercek',shared('lens'+variant,()=>lens(variant)),epoxy,0,axis,base)
  mesh(f,'Yansıtıcı çanak',lathe([[0,0],[.71,0],[1.17,.68],[1.18,.74],[1.01,.76],[.48,.20],[0,.2]]),
    tin,0,axis,base+2.84).rotation.x=PI/2
  const chip=new T.MeshStandardMaterial({color:0x443550,roughness:.31,emissive:0xf5baff})
  mesh(f,'940 nm yonga',block(.55,.55,.21,.03),chip,0,axis,base+3.14)
  const bond=shared('led-bond',()=>new T.TubeGeometry(new T.CubicBezierCurve3(
    V(0,0,3.22),V(.36,.02,4.32),V(1.42,0,4.19),V(1.45,0,3.08)),32,.023,10))
  mesh(f,'Bağ teli',bond,gold,0,axis,base)
  const sprite=glow()
  sprite.position.set(0,axis,base+4.05)
  f.add(sprite)
  g.userData.setEmission=value=>{
    const k=T.MathUtils.clamp(value,0,1)
    chip.emissiveIntensity=k*4
    sprite.visible=k>0
    sprite.material.opacity=k*.58
  }
  g.userData.setEmission(0)
  return g
}
