import * as T from 'three'
import { DESK_Y, MAT_Y } from './benchLayout.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

function surface(width, depth, material, y) {
  const mesh = new T.Mesh(new T.PlaneGeometry(width, depth), material)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = y
  return mesh
}

// Moulded rubber grain. The same pits modulate reflectance and relief.
function rubber() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d')
  const pixels = ctx.createImageData(1024, 1024)
  let seed = 86
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = Math.imul(seed, 1664525) + 1013904223
    pixels.data.fill(212 + (seed >> 25), i, i + 3)
    pixels.data[i + 3] = 255
  }
  ctx.putImageData(pixels, 0, 0)
  const map = new T.CanvasTexture(canvas)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(10, 4)
  return map
}

function stamp() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx.strokeStyle = ctx.fillStyle = '#e1ecee'
  ctx.lineWidth = 10
  ctx.stroke(new Path2D('M12 224 L126 24 L240 224 Z'))
  ctx.fill(new Path2D('M144 73 L86 148 L125 148 L108 202 L167 126 L129 126 Z'))
  ctx.font = 'bold 104px sans-serif'
  ctx.fillText('ESD  SAFE', 278, 142)
  ctx.font = '49px monospace'
  ctx.fillText('STATİK DAĞITICI MAT', 285, 216)
  return surface(42, 10.5, new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas), transparent: true, opacity: 0.35, depthWrite: false,
  }), -8.48)
}

export async function workMat(anisotropy) {
  const bench = new T.Group()
  const loader = new T.TextureLoader()
  const [map, normalMap, roughnessMap] = await Promise.all(['diff', 'nor_gl', 'rough'].map(async (name) => {
    const t = await loader.loadAsync(import.meta.env.BASE_URL + 'textures/wood_table_001_' + name + '_2k.jpg')
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.repeat.set(12, 12)
    t.rotation = Math.PI / 2
    t.anisotropy = anisotropy
    return t
  }))
  map.colorSpace = T.SRGBColorSpace
  const desk = surface(8000, 8000, new T.MeshStandardMaterial({
    map, normalMap, roughnessMap, roughness: 0.88, normalScale: new T.Vector2(0.45, 0.45),
  }), -10.55)
  desk.receiveShadow = true
  const grain = rubber()
  grain.anisotropy = Math.min(8, anisotropy)
  const mat = new T.Mesh(new RoundedBoxGeometry(750, 2, 300, 4, 0.9),
    new T.MeshStandardMaterial({
      color: 0x466f87, map: grain, bumpMap: grain, bumpScale: 0.065, roughness: 0.79,
    }))
  mat.position.set(0, -9.51, 69)
  mat.castShadow = mat.receiveShadow = true
  const label = stamp()
  label.position.set(-73, -8.48, -68)
  bench.add(desk, mat, label)
  return bench
}

// A soft footprint remains under each board even on the side facing the key light.
export function contact() {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 480
  const ctx = canvas.getContext('2d')
  for (const [blur, alpha] of [[36, 0.45], [9, 0.67]]) {
    ctx.shadowColor = 'rgba(0,0,0,' + alpha + ')'
    ctx.shadowBlur = blur
    ctx.fillRect(70, 79, 500, 322)
  }
  return surface(106.67, 80, new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false,
  }), -8.47)
}

const V = (...v) => new T.Vector3(...v)

// Prevent spline overshoot from sinking the jacket through the desk or mat.
export function followSurface(curve, radius) {
  const sample = curve.getPoint.bind(curve)
  curve.getPoint = (t, out) => {
    const v = sample(t, out)
    const edge = Math.max(Math.abs(v.x) - 375, Math.abs(v.z - 69) - 150)
    const floor = T.MathUtils.lerp(MAT_Y, DESK_Y, T.MathUtils.smoothstep(edge, 3, 15))
    v.y = Math.max(v.y, floor + radius + 0.02)
    return v
  }
}

// Each strain relief sets the tangent of the flexible part of the cable.
export function usb(port, side) {
  const group = new T.Group(), micro = new T.Group(), plug = new T.Group()
  group.name = 'USB veri kablosu'
  micro.name = 'Mikro USB fişi'
  plug.name = 'USB-A fişi'
  group.add(micro, plug)
  const sign = side === 'tx' ? -1 : 1
  const rubber = new T.MeshStandardMaterial({ color: 0x171a20, roughness: 0.55 })
  const steel = new T.MeshStandardMaterial({ color: 0xc6c6c8, metalness: 0.8, roughness: 0.31 })
  function add(parent, geo, material, x = 0) {
    const m = new T.Mesh(geo, material)
    m.castShadow = m.receiveShadow = true
    m.position.x = x
    parent.add(m)
    return m
  }
  add(micro, new RoundedBoxGeometry(4, 1.9, 6.8, 2, 0.3), steel, -10)
  add(micro, new RoundedBoxGeometry(13.4, 5.55, 10.2, 3, 1.1), rubber, -18.2)
  add(micro, new T.CylinderGeometry(2, 2.5, 8, 32).rotateZ(Math.PI / 2), rubber, -28)
  add(plug, new RoundedBoxGeometry(11, 4.5, 12, 2, 0.3), steel, -4.6)
  add(plug, new RoundedBoxGeometry(16, 7.5, 15, 3, 1.35), rubber, 9.3)
  add(plug, new T.CylinderGeometry(3, 2, 7, 24).rotateZ(Math.PI / 2), rubber, 20)
  for (let i = 0; i < 5; i++) {
    add(micro, new T.TorusGeometry(2.35 - i * 0.08, 0.22, 8, 24).rotateY(Math.PI / 2), rubber, -25.8 - i * 1.35)
    add(plug, new T.TorusGeometry(2.83 - i * 0.17, 0.19, 8, 24).rotateY(Math.PI / 2), rubber, 17.2 + i * 1.23)
  }
  plug.position.copy(port.position)
  plug.quaternion.setFromUnitVectors(V(1, 0, 0), port.direction)
  const jacket = add(group, new T.BufferGeometry(), rubber)
  let last
  function route(board, gap) {
    const start = board.localToWorld(V(-gap, 5.65, 0))
    if (last?.equals(start)) return
    last = start
    micro.position.copy(start)
    micro.rotation.y = board.rotation.y
    const end = plug.localToWorld(V(23, 0, 0))
    const x = Math.abs(start.x), y = start.y
    const point = (x, y, z) => V(sign * x, y, z)
    const mat = MAT_Y + 1.76, desk = DESK_Y + 1.76
    const path = new T.CatmullRomCurve3([
      point(x + 31, y, start.z), point(x + 42, y - 1, start.z - 1),
      point(x + 54, (y + mat) / 2, start.z - 9), point(x + 59, mat + 1, start.z - 22),
      point(x + 53, mat, -39), point(x + 30, mat, -52),
      point(181, mat, -65), point(148, mat, -81), point(138, desk, -106),
      point(144, desk, -146), point(165, desk, -183), point(171, desk, -213),
      point(168, desk, end.z + 28), point(169, desk + 1, end.z + 12),
      end.clone().addScaledVector(port.direction, 7).add(V(0, -1, 2)), end,
    ])
    // Preserve detail on the short bends next to the plugs.
    path.getUtoTmapping = t => t
    followSurface(path, 1.72)
    jacket.geometry.dispose()
    jacket.geometry = new T.TubeGeometry(path, 160, 1.72, 12)
  }
  return { group, route }
}

export function infrared(scene) {
  const beam = new T.Mesh(
    new T.CylinderGeometry(2.2, 42, 1, 48, 1, true).rotateZ(Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.FrontSide,
      vertexShader: `varying float k;
        varying vec3 surface,eye;
        void main(){
          k=uv.y;
          vec4 p=modelViewMatrix*vec4(position,1.);
          surface=normalMatrix*normal;
          eye=-p.xyz;
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader: `varying float k;
        varying vec3 surface,eye;
        void main(){
          float edge=max(0.,dot(normalize(surface),normalize(eye)));
          gl_FragColor=vec4(.48,.12,1.,smoothstep(0.,.9,edge)*(.2*k*k+.025));
        }`,
    }),
  )
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d'),
    glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [t, c] of [
    [0, '#ffffff'],
    [0.17, '#eedbff'],
    [0.36, '#bb6fffaa'],
    [1, '#822aff00'],
  ])
    glow.addColorStop(t, c)
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 128, 128)
  const flare = new T.Sprite(
    new T.SpriteMaterial({
      map: new T.CanvasTexture(canvas),
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  flare.scale.setScalar(18)
  beam.visible = flare.visible = false
  scene.add(beam, flare)
  return (on, start, length) => {
    beam.visible = flare.visible = on
    if (!on) return
    beam.scale.set(length, 1, 1)
    beam.position.copy(start)
    beam.position.x += length / 2
    flare.position.copy(start)
  }
}
