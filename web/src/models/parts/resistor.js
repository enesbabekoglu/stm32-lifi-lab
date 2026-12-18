import * as T from 'three'
import { V, PI, part, frame, mesh, shared, bends, wire, combine, tin, lathe, texture } from './common.js'

const palette=['#161516','#703523','#c31a19','#ef6e13','#edbc06','#248249','#175daa','#723691','#888887','#fcfaf5']
const names=['siyah','kahverengi','kırmızı','turuncu','sarı','yeşil','mavi','mor','gri','beyaz']

export function bandCode(ohms, bands=4) {
  const digits = bands-2
  const power=Math.floor(Math.log10(ohms))-digits+1
  const significand=ohms/10**power
  if(![4,5].includes(bands)||!Number.isFinite(significand)||power< -2||power>9||
    Math.abs(significand-Math.round(significand))>1e-6) throw new RangeError('Direnç değeri bantlara sığmıyor')
  return [...String(Math.round(significand))].map(Number).concat(power,bands===4?-1:1)
}

function enamel(code,body) {
  const key=body+code.join('/')
  return shared('paint'+key,()=>{
    const map=texture(key,32,2048,(ctx,w,h)=>{
      ctx.fillStyle=body==='metal'?'#68a9cb':'#deb384'
      ctx.fillRect(0,0,w,h)
      const bands=code.length===4?[.125,.34,.52,.863]:[.125,.298,.45,.602,.863]
      code.forEach((digit,i)=>{
        const y=h*(1-bands[i]), size=h*(i===code.length-1?.062:.077)
        ctx.fillStyle=digit===-1?'#b5853a':digit===-2?'#b8babc':palette[digit]
        ctx.fillRect(0,y-size/2,w,size)
      })
    })
    const metallic=texture('metal'+key,8,512,(ctx,w,h)=>{
      ctx.fillStyle='#000'
      ctx.fillRect(0,0,w,h)
      if(code.length===4) {
        ctx.fillStyle='#ccc'
        ctx.fillRect(0,h*.106,w,h*.062)
      }
    })
    return new T.MeshStandardMaterial({map,metalnessMap:metallic,metalness:1,roughness:.36})
  })
}

export function createResistor({pins:[a,b],ohms,body='carbon',bands=4,mount='flat'}) {
  const code=bandCode(ohms,bands)
  const colors=code.map(n=>n===-1?'altın':n===-2?'gümüş':names[n])
  const value=ohms>=1000?String(ohms/1000).replace('.',',')+' kΩ':ohms+' Ω'
  const g=part('resistor',{'1':a,'2':b},value+' direnç',
    (body==='metal'?'Metal':'Karbon')+' film direnç. Kutupsuzdur. Renkler '+colors.join(', ')+'.',
    ['¼ W',bands===4?'±%5':'±%1','6,3 × Ø2,4 mm','1 ve 2 uçları yer değiştirebilir.'])
  const span=a.distanceTo(b), upright=mount==='standing'||span<7.62-1e-5
  const f=frame(g,a,b.clone().sub(a))
  const shape=[[0,-3.15],[.44,-3.15],[.72,-3.11],[.94,-3.02],[1.09,-2.91],[1.18,-2.76],[1.20,-2.59],
    [1.2,-2.32],[1.18,-2.16],[1.12,-2],[1.03,-1.84],[.995,-1.65],[.99,-1.48]]
  const profile=[...shape,...shape.slice().reverse().map(([r,y])=>[r,-y])]
  const m=mesh(f,'Renk bantları · '+value,lathe(profile),enamel(code,body),
    upright?0:span/2,upright?4.45:1.38)
  if(!upright) m.rotation.z=-PI/2
  const leads=shared('R'+[span,upright],()=>{
    const paths=upright?
      [[[0,-6,0],[0,1.5,0]],[[0,7.45,0],[0,9.35,0],[span,9.35,0],[span,-6,0]]]:
      [0,span].map(x=>[[x,-6,0],[x,1.38,0],[span/2,1.38,0]])
    return combine(paths.map(p=>wire(bends(p,upright?1.12:Math.min(.95,span/2-3.08)),.275)))
  })
  mesh(f,'Kalaylı uçlar',leads,tin)
  return g
}
