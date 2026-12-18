import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createNucleoL011K4 } from '../src/models/nucleo/nucleo.js'

const scene = new T.Scene()
const renderer = new T.WebGLRenderer({antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 0.86
renderer.outputColorSpace = T.SRGBColorSpace
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
document.body.append(renderer.domElement)
scene.background = new T.Color(0xeaecef)
const pmrem = new T.PMREMGenerator(renderer)
const room = new RoomEnvironment()
room.children[1].material.color.set(0xbabfd0)
room.children[2].material.color.set(0x525460)
room.rotation.y = 0.46
scene.environment = pmrem.fromScene(room,0.023).texture
scene.environmentIntensity = 0.55
pmrem.dispose()
room.dispose()

const key = new T.DirectionalLight(0xfffcfa,1.96)
key.position.set(-27,72,45)
key.target.position.set(16,0,0)
key.castShadow = true
key.shadow.mapSize.set(2048,2048)
Object.assign(key.shadow.camera,{left:-33,right:33,bottom:-33,top:33,near:10,far:160})
key.shadow.normalBias = 0.033
key.shadow.bias = -0.00006
key.shadow.radius = 6
const fill = new T.DirectionalLight(0xfafaff,2.81)
fill.position.set(-41,-70,-38)
scene.add(key,key.target,fill)

// Fixed desk and board. Integrate the broad shadow of an area light in
// desk space, with a much smaller penumbra where each pin touches the desk.
const floor = document.createElement('canvas')
floor.width = floor.height = 1536
const ctx = floor.getContext('2d')
ctx.fillStyle = '#eceef2'
ctx.fillRect(0,0,1536,1536)
ctx.translate(768,768)
ctx.scale(12,12)
ctx.fillStyle = '#172135'
for (const [dx,dz,blur,opacity] of [[0,0,64,0.15],[3,-2,42,0.18],[5.5,-4,33,0.1]]) {
  ctx.filter = 'blur(' + blur + 'px)'
  ctx.globalAlpha = opacity
  ctx.fillRect(-25.145+dx,-9.27+dz,50.29,18.54)
}
for (let i=0;i<15;i++) for (const s of [-1,1]) {
  const x = 2.54*i-16.245, z = 7.62*s
  ctx.filter = 'blur(6px)'
  ctx.globalAlpha = 0.52
  ctx.fillRect(x-0.45,z-0.45,0.9,0.9)
}
const floorMap = new T.CanvasTexture(floor)
floorMap.colorSpace = T.SRGBColorSpace
const desk = new T.Mesh(new T.PlaneGeometry(1500,1500),new T.MeshBasicMaterial({map:floorMap,toneMapped:false}))
floorMap.repeat.setScalar(1500/128)
floorMap.offset.setScalar((1-1500/128)/2)
desk.position.x = 16.245
desk.rotation.x = -Math.PI/2
desk.position.y = -6.025

const board = createNucleoL011K4()
const anisotropy = renderer.capabilities.getMaxAnisotropy()
board.traverse(object => {
  const materials = Array.isArray(object.material) ? object.material : [object.material]
  for (const m of materials) if (m?.map) m.map.anisotropy = anisotropy
})
scene.add(desk,board)
const camera = new T.PerspectiveCamera(19,1,0.1,1200)
const controls = new OrbitControls(camera,renderer.domElement)
controls.minDistance = 6
controls.maxDistance = 475
const views = {
  photo: [[16.21,1.17,0],[0.564,0.658,-0.483],48,52],
  top: [[16,3,0],[0,1,0.0001],26,58],
  macro: [[23,4.5,0],[0.57,1,-0.065],13.47,18.5],
  usb: [[-6,5,0],[-31,6,-9],11.06,18.1],
  bottom: [[16,1,0],[0,-1,0.214],27,59],
}
let view = 'photo'
function draw() {
  desk.visible = camera.position.y > 0
  renderer.render(scene,camera)
}
function preset(name) {
  view = name
  const [target,direction,h,w] = views[name]
  const dist = Math.max(h,w/camera.aspect) / (2*Math.tan(T.MathUtils.degToRad(camera.fov/2)))
  controls.target.fromArray(target)
  camera.position.fromArray(direction).setLength(dist).add(controls.target)
  controls.removeEventListener('change',draw)
  controls.update()
  controls.addEventListener('change',draw)
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed',b.dataset.view === name)
  draw()
}
function resize() {
  renderer.setSize(innerWidth,innerHeight,false)
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  preset(view)
}
for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => preset(b.dataset.view)
for (const b of document.querySelectorAll('[data-led]')) {
  b.setAttribute('aria-pressed',false)
  b.onclick = () => {
    const on = b.getAttribute('aria-pressed') !== 'true'
    b.setAttribute('aria-pressed',on)
    board.userData.leds[b.dataset.led].setOn(on)
    draw()
  }
}
const bridge = document.querySelector('#bridge')
bridge.onclick = () => {
  const part = board.getObjectByName('shunt')
  part.visible = !part.visible
  bridge.setAttribute('aria-pressed',part.visible)
  draw()
}

const panel = document.querySelector('aside')
const ray = new T.Raycaster()
const down = new T.Vector2()
renderer.domElement.onpointerdown = e => down.set(e.clientX,e.clientY)
renderer.domElement.onpointerup = e => {
  if (down.distanceTo(new T.Vector2(e.clientX,e.clientY)) > 4) return
  ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera)
  const hits = ray.intersectObject(board)
  let obj = hits.find(hit => {
    for (let p = hit.object; p; p = p.parent) if (!p.visible) return false
    return true
  })?.object
  while (obj && !obj.userData.info) obj = obj.parent
  panel.hidden = !obj
  if (obj) {
    panel.querySelector('strong').textContent = obj.userData.info.title
    panel.querySelector('p').textContent = obj.userData.info.description
  }
}
addEventListener('resize',resize)
resize()
window.nucleo = { board, renderer, scene, camera, preset, draw }
