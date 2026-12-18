import * as T from 'three'
import { Batch, profile, finish, solder, metal, gold, black, resin, white } from './geometry.js'
import { chipPrint, markPrint } from './print.js'

const steel = finish('Steel',0xcacacc,0.86,0.26)
const brass = finish('Brass',0x876d35,0.78,0.38)
const ink = code => finish(code,0x8a847b,0,0.58,{map:markPrint(code),transparent:true,depthWrite:false})

// Local origin on the mask at the centre of each package. Gull-wing cross
// section starts inside the mould and finishes with a flat solder foot.
function leads(batch, x, z, sides, count, spacing, half, span, h, thickness) {
  const a = half, b = span
  const lead = profile([[a-0.12,h],[a+0.14,h],[a+0.22,h-0.04],[a+0.29,h-0.12],
    [b-0.37,0.24],[b-0.32,0.196],[b,0.17],[b,0.05],[b-0.36,0.073],[b-0.46,0.13],
    [b-0.5,0.2],[a+0.18,h-0.19],[a+0.115,h-0.139],[a-0.12,h-0.139]],thickness,0.014)
  for (const side of sides) {
    const angle = Math.PI/2 * side, c = Math.cos(angle), s = Math.sin(angle)
    for (let i=0;i<count;i++) {
      const offset = (i - (count-1)/2) * spacing
      const dx = x + s*offset, dz = z + c*offset
      batch.add(lead,metal,dx,0,dz,angle)
      batch.box(solder,dx+c*(b-0.189),0.055,dz-s*(b-0.189),0.91,0.11,thickness+0.16,0.046,angle)
    }
  }
}

export function qfp(group, bottom) {
  const b = new Batch(group)
  const part = bottom ? 'STM32F103CBT6' : 'STM32L011K4T6'
  b.box(resin,0,0.84,0,7,1.38,7,0.152)
  b.box(resin,0,0.778,0,7.029,0.066,7.029,0.029)
  b.stamp(finish(part,0xffffff,0,0.59,{map:chipPrint(part)}),0,1.533,0,6.71,6.71)
  leads(b,0,0,[0,1,2,3],bottom ? 12 : 8,bottom ? 0.5 : 0.8,3.5,4.5,0.857,bottom ? 0.195 : 0.321)
  b.end()
}

export function switchIC(group) {
  const b = new Batch(group)
  b.box(resin,0,0.895,0,4.94,1.47,3.9,0.142)
  leads(b,0,0,[1,3],4,1.27,1.95,3.06,0.934,0.423)
  b.stamp(ink('ST890'),-0.38,1.638,0,2.95,1.36,Math.PI/2)
  b.stamp(ink('7L35'),0.85,1.64,0,1.95,0.87,Math.PI/2)
  b.add(new T.CylinderGeometry(0.263,0.263,0.01,24),black,-1.78,1.634,1.27)
  b.end()
}

export function regulator(group) {
  const b = new Batch(group)
  b.box(resin,0,0.547,0,2.94,0.947,2.94,0.092)
  b.stamp(ink('L33'),0,1.027,0,1.74,0.78,Math.PI/2)
  for (const s of [-1,1]) for (let i=-1;i<=1;i++) {
    b.box(metal,s*1.362,0.113,i*0.8,0.717,0.226,0.433,0.052)
  }
  b.end()
}

export function sot(b,x,z,five = false) {
  b.box(black,x,0.627,z,1.58,1.024,2.88,0.085)
  for (const side of [-1,1]) {
    const positions = five ? (side < 0 ? [-1,0,1] : [-1,1]) : side < 0 ? [0] : [-1,1]
    for (const i of positions) {
      b.box(metal,x+side*1.17,0.113,z+i*0.95,0.674,0.226,0.419,0.045)
      b.box(metal,x+side*0.864,0.366,z+i*0.95,0.27,0.53,0.372,0.04)
    }
  }
}

export function crystal(b,x,z,large = false) {
  const w = large ? 2.5 : 1.5
  b.box(solder,x,0.083,z,w+0.17,0.166,3.42,0.068)
  b.box(resin,x,0.363,z,w,0.494,3.2,0.104)
  b.box(brass,x,0.594,z,w,0.128,3.2,0.063)
  b.box(metal,x,0.714,z,w-0.174,0.153,3.032,0.074)
}

export function power(b) {
  b.box(resin,29.45,0.921,0,3.56,1.561,6.43,0.111)
  b.box(metal,31.876,0.216,0,1.52,0.431,3.49,0.041)
  leads(b,29.45,0,[2],3,2.29,1.78,3.53,0.94,0.812)
  b.stamp(ink('LD1117'),29.45,1.712,0,4.36,2.19,Math.PI/2)
  const tan = finish('Tantalum',0xce9138,0.05,0.432)
  for (const [x,z] of [[24.17,-0.34],[33.12,-3.61]]) {
    b.box(tan,x,0.915,z,3.2,1.553,1.65,0.141)
    b.box(brass,x-0.91,1.694,z,0.362,0.026,1.39)
    for (const s of [-1,1]) b.box(metal,x+s*1.401,0.293,z,0.553,0.585,1.37,0.063)
  }
}

export function usb(group) {
  const b = new Batch(group)
  // Shell folded around the tapered B opening, rolled front lip and rear crimps.
  const section = [[-3.67,2.584],[-3.67,0.948],[-2.79,0.06],[2.79,0.06],
    [3.67,0.948],[3.67,2.584],[3.425,2.584],[3.425,1.035],[2.668,0.304],
    [-2.668,0.304],[-3.425,1.035],[-3.425,2.584]]
  b.add(profile(section,5.69,0.027),steel,0,0,0,-Math.PI/2)
  b.add(profile(section,0.119,0.112),metal,-2.85,0,0,-Math.PI/2)
  b.box(steel,-0.15,2.625,0,5.52,0.285,7.367,0.113)
  b.box(metal,-2.889,2.647,0,0.236,0.342,7.46,0.107)
  b.box(black,1.261,1.373,0,2.841,2.26,6.864,0.142)
  b.box(black,-1.158,1.61,0,2.758,0.571,4.847,0.119)
  for (let i=-2;i<=2;i++) {
    b.box(gold,-1.189,1.314,0.65*i,2.482,0.097,0.298,0.041)
    b.box(metal,3.068,0.211,0.65*i,1.08,0.418,0.381,0.048)
    b.box(solder,3.419,0.069,0.65*i,0.722,0.134,0.453,0.047)
  }
  for (const s of [-1,1]) {
    b.box(metal,2.129,0.17,3.785*s,1.41,0.331,1.434,0.112)
    b.box(steel,2.078,0.852,3.634*s,1.106,1.53,0.36,0.103)
    b.box(metal,-1.067,0.099,3.727*s,1.387,0.185,0.977,0.082)
    b.box(steel,-1.066,0.693,3.657*s,0.983,1.292,0.214,0.052)
    b.box(black,2.555,2.556,s*1.936,0.917,0.317,0.874,0.133)
    b.box(metal,2.585,2.73,s*2.763,1.042,0.266,0.842,0.129)
    b.box(steel,2.961,2.182,s*2.763,0.29,1.12,0.842,0.116)
    b.box(metal,-1.46,0.353,s*1.268,2.41,0.117,0.947,0.045)
  }
  b.box(white,-0.29,2.813,0,4.382,0.097,6.978,0.046,-0.012)
  b.stamp(finish('L011K4',0xffffff,0,0.73,{map:chipPrint('L011K4')}),-0.29,2.868,0,4.33,6.92,-0.012)
  b.end()
}

export function reset(group) {
  const b = new Batch(group)
  b.box(black,0,0.67,0,2.57,1.194,3.852,0.12)
  b.box(steel,0,1.338,0,2.657,0.27,3.964,0.11)
  b.box(brass,0,1.478,0,1.986,0.164,3.156,0.082)
  b.box(black,1.459,0.679,0,0.901,0.991,1.923,0.124)
  for (const s of [-1,1]) {
    b.box(solder,0,0.082,s*2.693,2.364,0.164,1.74,0.053)
    b.box(metal,0,0.753,s*1.927,2.484,1.306,0.276,0.047)
    b.box(metal,0,0.256,s*2.236,0.978,0.315,0.624,0.052)
    b.box(metal,-1.259,0.968,s*1.322,0.254,0.83,0.632,0.056)
  }
  b.end()
}

export function shunt(group) {
  const b = new Batch(group)
  for (const s of [-1,1]) {
    b.box(black,0,1.614,s*0.994,4.934,3.228,0.501,0.096)
    b.box(black,0,3.373,s*0.978,2.09,0.419,0.512,0.083)
    b.box(black,0,3.823,s*0.923,1.263,0.674,0.654,0.091)
    b.box(black,0,4.051,s*0.923,1.78,0.316,0.654,0.084)
    b.box(black,0,1.711,s*1.217,3.916,0.336,0.129,0.046)
    b.box(black,2.241*s,2.24,0,0.531,4.48,2.484,0.083)
    b.box(black,2.01*s,4.178,0,0.994,0.636,2.49,0.101)
    b.box(black,s*0.582,1.62,0,0.351,3.24,1.74,0.051)
    b.box(brass,0,2.241,s*0.487,3.469,1.47,0.183,0.071)
    b.box(black,0,3.174,s*0.825,4.147,0.26,0.524,0.064)
  }
  b.box(black,0,0.985,0,0.912,1.97,1.78)
  b.end()
}

export function idd(group) {
  const b = new Batch(group)
  b.box(black,0,1.119,0,2.43,2.212,4.976,0.116)
  for (const s of [-1,1]) {
    b.box(metal,-1.24,0.131,s*1.27,0.92,0.241,0.951,0.057)
    b.box(gold,0,2.105,s*1.27,0.617,0.637,0.617,0.062)
    b.box(black,0.011,2.214,s*1.27,1.395,0.107,1.384,0.048)
  }
  b.box(brass,0,2.289,0,0.43,0.121,2.58,0.039)
  b.end()
}

export function led(group, large, color) {
  const b = new Batch(group)
  const w = large ? 2.734 : 1.575, d = large ? 2.573 : 0.819
  const h = large ? 1.421 : 0.59
  for (const s of [-1,1]) b.box(metal,s*w*0.443,0.117,0,0.78,0.233,d+0.076,0.072)
  b.box(white,0,h*0.427,0,w,h*0.82,d,0.109)
  const lens = finish('Lens',large ? 0xe8dcc4 : 0xe3d496,0.083,0.28)
  const die = finish('Die',0xad9259,0.31,0.314)
  if (large) {
    b.add(new T.CylinderGeometry(1.043,0.957,0.287,32),lens,0,h*0.893,0)
    for (const s of [-1,1]) b.box(die,s*0.237,h*1.001,0,0.287,0.12,0.328,0.056)
  } else {
    b.box(lens,0,h*0.833,0,w*0.635,h*0.477,d*0.926,0.081)
    b.box(die,0,h*1.048,0,0.221,0.041,0.214,0.021)
    b.box(brass,-0.595,h*0.84,0,0.119,0.023,d*0.744)
  }
  b.end()
  const halo = new T.MeshBasicMaterial({ transparent:true, blending:T.AdditiveBlending,
    depthWrite:false, opacity:0, map:glowMap(), toneMapped:false })
  const size = large ? 4.68 : 3.54
  const glow = new T.Mesh(new T.PlaneGeometry(size,size),halo)
  glow.name = group.name + ' · Işık'
  glow.rotation.x = -Math.PI/2
  glow.position.y = 0.029
  glow.raycast = () => {}
  group.add(glow)
  const base = new T.Color(color)
  const led = {
    setOn(value, color) {
      const intensity = T.MathUtils.clamp(Number(value) || 0,0,1)
      lens.emissive.set(color ?? base)
      lens.emissiveIntensity = intensity * 3.6
      halo.color.copy(lens.emissive)
      halo.opacity = intensity * 0.82
      glow.visible = intensity > 0
      die.emissive.copy(lens.emissive)
      die.emissiveIntensity = intensity * 12
    },
  }
  led.setOn(false)
  return led
}

let glowTexture
function glowMap() {
  if (!glowTexture) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const ctx = canvas.getContext('2d')
    const gradient = ctx.createRadialGradient(64,64,0,64,64,64)
    gradient.addColorStop(0,'#fff')
    gradient.addColorStop(0.38,'#ffffff80')
    gradient.addColorStop(1,'#ffffff00')
    ctx.fillStyle = gradient
    ctx.fillRect(0,0,128,128)
    glowTexture = new T.CanvasTexture(canvas)
  }
  return glowTexture
}
