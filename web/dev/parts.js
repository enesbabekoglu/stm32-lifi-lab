import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createBreadboard400, holePos as h, railPos } from '../src/models/parts/breadboard.js'
import { createJumper } from '../src/models/parts/jumper.js'
import { createResistor } from '../src/models/parts/resistor.js'
import { createCeramicCap,createElectrolytic } from '../src/models/parts/capacitors.js'
import { createIRLed } from '../src/models/parts/irLed.js'
import { createTO92 } from '../src/models/parts/to92.js'
import { createDIP8 } from '../src/models/parts/dip8.js'
import { createBPW34 } from '../src/models/parts/bpw34.js'

const scene=new T.Scene()
const camera=new T.PerspectiveCamera(31,1,.25,1000)
const renderer=new T.WebGLRenderer({antialias:true})
renderer.setPixelRatio(Math.min(2,devicePixelRatio))
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=.87
renderer.outputColorSpace=T.SRGBColorSpace
renderer.transmissionResolutionScale=1
document.body.append(renderer.domElement)
const pmrem=new T.PMREMGenerator(renderer)
const room=new RoomEnvironment()
scene.environment=pmrem.fromScene(room,.035).texture
room.dispose()
pmrem.dispose()
scene.environmentIntensity=.46
scene.background=new T.Color(0x98a1ae)
const light=new T.DirectionalLight(0xfff6ea,2.26)
light.position.set(-54,98,49)
light.castShadow=true
light.shadow.mapSize.set(4096,4096)
Object.assign(light.shadow.camera,{left:-64,right:64,top:64,bottom:-64,near:32,far:224})
light.shadow.normalBias=.023
light.shadow.bias=-.000025
light.shadow.radius=7
scene.add(light)
const rim=new T.DirectionalLight(0xcbe4ff,.54)
rim.position.set(23,14,-55)
scene.add(rim)
const ground=new T.Mesh(new T.PlaneGeometry(5000,5000),new T.MeshStandardMaterial({color:0x6d7985,roughness:.81}))
ground.rotation.x=-Math.PI/2
ground.position.y=-8.51
ground.receiveShadow=true
scene.add(ground)

// Keep contact shading in the inspection scene so removable models never
// carry a shadow with them.
function contact(width,depth,y,paint) {
  const canvas=document.createElement('canvas')
  canvas.width=2048
  canvas.height=Math.round(canvas.width*depth/width)
  const ctx=canvas.getContext('2d')
  ctx.scale(canvas.width/width,canvas.height/depth)
  ctx.translate(width/2,depth/2)
  paint(ctx)
  const mat=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),color:0x101522,transparent:true,depthWrite:false})
  const shade=new T.Mesh(new T.PlaneGeometry(width,depth),mat)
  shade.position.y=y
  shade.rotation.x=-Math.PI/2
  scene.add(shade)
}
contact(140,104,-8.49,ctx=>{
  for(let i=0;i<70;i++) {
    ctx.fillStyle='rgba(0,0,0,.014)'
    const spread=13*(i/70)**2.65
    ctx.beginPath()
    ctx.roundRect(-42-spread,-27-spread,84+2*spread,54+2*spread,spread)
    ctx.fill()
  }
})

const back=p=>railPos('back','inner',p)
const neg=p=>railPos('back','outer',p)
const groundRail=p=>railPos('front','inner',p)
const resistor=(a,b,ohms,mount='standing')=>createResistor({pins:[a,b],ohms,mount})
const ceramic=(a,b,code,style='mlcc')=>createCeramicCap({pins:[a,b],code,style})
const led=createIRLed({pins:{anode:h(30,'f'),cathode:h(30,'e')}})
const photo=createBPW34({pins:{anode:h(2,'e'),cathode:h(2,'f')}})
const shroud=photo.getObjectByName('Işık siperi')
scene.add(createBreadboard400(),led,photo,
  createTO92({pins:{E:h(28,'b'),B:h(29,'b'),C:h(30,'b')}}),
  createDIP8({pin1:h(5,'e')}),
  resistor(h(25,'d'),h(29,'d'),470,'flat'),
  resistor(h(29,'a'),groundRail(29.5),10000),
  resistor(h(30,'i'),back(29.5),47),
  resistor(h(6,'h'),h(7,'h'),22000),
  resistor(h(7,'b'),h(11,'b'),4700,'flat'),
  ceramic(h(6,'i'),h(7,'i'),'470','disc'),
  ceramic(h(7,'c'),h(9,'c'),'104'),
  ceramic(back(27.5),neg(27.5),'104'),
  ceramic(h(4,'a'),groundRail(3.5),'102'),
  createElectrolytic({pins:{plus:back(25.5),minus:neg(25.5)},uF:100}),
  createElectrolytic({pins:{plus:h(8,'i'),minus:h(9,'i')},uF:10}),
  createJumper({from:h(15,'a'),to:h(25,'a'),color:0xffc408}),
  createJumper({from:h(17,'a'),to:railPos('front','outer',17.5),color:0xd41815}),
  createJumper({from:h(28,'a'),to:groundRail(27.5),color:0x1b1c22}),
  createJumper({from:h(2,'g'),to:h(7,'g'),color:0xffbc09})
)

contact(84,54.3,.012,ctx=>{
  const shade=(x,z,w,d,opacity)=>{
    ctx.save()
    ctx.translate(x,z)
    ctx.scale(w,d)
    const gradient=ctx.createRadialGradient(0,0,0,0,0,1)
    gradient.addColorStop(0,'rgba(0,0,0,'+opacity+')')
    gradient.addColorStop(.5,'rgba(0,0,0,'+opacity*.44+')')
    gradient.addColorStop(1,'rgba(0,0,0,0)')
    ctx.fillStyle=gradient
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  for(const obj of scene.children.filter(o=>o.userData.pins&&o.userData.kind!=='breadboard')) {
    for(const {position:p} of obj.userData.pins) shade(p.x,p.z,2.2,2.2,.28)
    const box=new T.Box3().setFromObject(obj),c=box.getCenter(new T.Vector3())
    const size=box.getSize(new T.Vector3())
    if(size.y<23) shade(c.x,c.z,size.x*.61+1.74,size.z*.61+1.74,.34)
  }
})

const controls=new OrbitControls(camera,renderer.domElement)
controls.maxDistance=270
controls.minDistance=4
const views={
  overview:['Genel',[0,1.1,0],[33,105,113]],
  board:['Deney tahtası',[1,0,-16],[6,29,12]],
  dupont:['Dupont',[8,16,15],[-30,22,61]],
  latch:['Kilit',[24.13,8,13.97],[10,7,28]],
  short:['Kısa bağlantı',[32,1,18],[-7,16,13]],
  flat:['Yatay direnç',[-16.5,1.5,11.5],[1,13,16]],
  standing:['Dik direnç',[36.5,4,-15],[16,13,-10]],
  disc:['Disk',[-22.9,4,-11.4],[5,7,-14]],
  mlcc:['MLCC',[-19,4,8.9],[4,7,12]],
  electrolytic:['Elektrolitik',[25,6,-21.8],[-26,12,-7]],
  smallCap:['10 µF',[-15.3,8,-11.43],[13,12,22]],
  transistor:['2N2222A',[34.3,5.9,11.43],[20,9,10]],
  opamp:['MCP6022',[-22.86,2,0],[-8,18,13]],
  ir:['IR LED',[43,4.8,0],[14,10,15]],
  emission:['IR kamera',[44,4.8,0],[16,5,9]],
  photo:['BPW34',[-34.3,4.8,0],[-15,6,5]],
  tube:['Siper',[-45,4,0],[-32,24,44]]
}
function render(){ renderer.render(scene,camera) }
function view(key) {
  const [,at,dir]=views[key]
  led.userData.setEmission(key==='emission'?1:0)
  shroud.visible=key==='tube'
  controls.target.set(...at)
  camera.position.set(...dir).add(controls.target)
  if(key==='overview'&&camera.aspect<1.35) camera.position.sub(controls.target).multiplyScalar(1.35/camera.aspect).add(controls.target)
  controls.removeEventListener('change',render)
  controls.update()
  controls.addEventListener('change',render)
  for(const el of document.querySelectorAll('button')) el.setAttribute('aria-pressed',String(el.dataset.view===key))
  render()
}
const nav=document.querySelector('nav')
for(const [key,[title]] of Object.entries(views)) {
  const button=document.createElement('button')
  button.textContent=title
  button.dataset.view=key
  button.onclick=()=>view(key)
  nav.append(button)
}
const params=new URLSearchParams(location.search)
if(params.has('clean')) nav.style.display='none'
function resize(){
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth,innerHeight)
  if(window.parts) render()
}
resize()
view(Object.hasOwn(views,params.get('view'))?params.get('view'):'overview')
window.addEventListener('resize',resize)
window.parts={view,views:Object.keys(views),scene,renderer}
