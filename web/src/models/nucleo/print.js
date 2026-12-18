import * as THREE from 'three'
import { left, length, width, pitch, row, headers, leds, topParts, bottomParts, swd } from './layout.js'

const blue = '#0a429f', turn = -Math.PI / 2
const maps = new Map()

// Both boards use the same artwork. WebGL clamps anisotropy to the device limit.
function print(key, w, h, pixels, draw) {
  if (maps.has(key)) return maps.get(key)
  const canvas = document.createElement('canvas')
  canvas.width = pixels
  canvas.height = Math.round(pixels * h / w)
  const ctx = canvas.getContext('2d')
  ctx.scale(canvas.width / w, canvas.height / h)
  draw(ctx)
  // Fine, deterministic mask and mould grain, shared across all copies.
  if (pixels >= 1024) {
    const image = ctx.getImageData(0,0,canvas.width,canvas.height)
    const data = image.data
    let seed = 112
    for (let i=0; i<data.length; i+=4) {
      seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
      const n = (seed >>> 28) - 7
      data[i] += n
      data[i+1] += n
      data[i+2] += n
    }
    ctx.putImageData(image,0,0)
  }
  const map = new THREE.CanvasTexture(canvas)
  map.name = key
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 16
  map.minFilter = THREE.LinearMipmapLinearFilter
  maps.set(key, map)
  return map
}

function text(c, str, x, y, size, angle = turn, max = 10, color = blue, weight = 600) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.font = weight + ' ' + size + 'px Arial, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(str, 0, 0, max)
  c.restore()
}

function dot(c, x, y, radius, color) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, radius, 0, 2 * Math.PI)
  c.fill()
}

function box(c, x, y, w, h, stroke = 0.088) {
  c.lineWidth = stroke
  c.strokeStyle = blue
  c.strokeRect(x - w / 2, y - h / 2, w, h)
}

function st(c, x, y, w, color = blue) {
  c.save()
  c.translate(x,y)
  c.rotate(turn)
  c.scale(w / 100, w / 100)
  c.translate(-50,-28)
  c.fillStyle = color
  c.fill(new Path2D('M9 0 H96 Q102 0 98 6 L63 53 Q61 56 55 56 H6 Q0 56 0 50 V9 Q0 0 9 0'))
  c.strokeStyle = color === blue ? '#f5f6f7' : '#28282b'
  c.lineWidth = 7.5
  c.lineJoin = 'round'
  c.stroke(new Path2D('M-1 45 H32 Q41 45 36 37 L23 20 Q17 11 28 11 H96 M63 11 L43 57'))
  c.restore()
}

function shade(c, x, y, w, h, strength = 0.55) {
  for (let i = 1; i <= 9; i++) {
    const d = i * 0.052
    c.fillStyle = 'rgba(36,29,24,' + strength / (i + 1) + ')'
    c.beginPath()
    c.roundRect(x-w/2-d, y-h/2-d, w+2*d, h+2*d, d + 0.07)
    c.fill()
  }
}

function mask(c, back) {
  c.translate(-left, width / 2)
  c.fillStyle = '#eef0fb'
  c.fillRect(left, -width/2, length, width)
  // Slight relief of copper runs and tented vias under the white solder mask.
  let seed = back ? 217 : 73
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 15; i++) {
    for (const s of [-1,1]) {
      const x = pitch * i, dx = (back ? 8.2 : 23) - x
      const end = x + Math.sign(dx) * (1 + rand() * 3.5)
      c.strokeStyle = '#98a4bc29'
      c.lineWidth = 0.13 + rand() * 0.12
      c.beginPath()
      c.moveTo(x, s * row)
      c.lineTo(x, s * 6.08)
      c.lineTo(end, s * (6.08 - Math.abs(end - x)))
      c.lineTo(end, s * 0.6)
      c.stroke()
      for (let j=0;j<12;j++) dot(c,x,s*row,0.764+j*0.042,'#1a182013')
    }
  }
  for (let i = 0; i < 175; i++) {
    const x = left + 0.3 + rand() * (length - 0.6), z = rand() * 17.6 - 8.8
    dot(c,x,z,0.145,'#969baa39')
    dot(c,x,z,0.076,'#6c73846a')
  }
  const center = back ? 8.25 : 23
  for (const s of [-1,1]) {
    shade(c,center+4.11*s,0,0.91,5.99,0.45)
    shade(c,center,4.11*s,5.99,0.91,0.45)
    if (!back) shade(c,10,s*2.61,4.41,0.97,0.43)
  }
  for (const [x,z,ref,rot,small,mark] of back ? bottomParts : topParts) {
    const l = small ? 1.24 : 1.97, w = small ? 0.54 : 0.86
    if (!ref.startsWith('SB') || mark) shade(c,x,z,rot ? w : l,rot ? l : w,0.41)
  }
}

export function laminate() {
  return print('FR4',6.4,1.6,512,c => {
    c.fillStyle = '#998a77'
    c.fillRect(0,0,6.4,1.6)
    for (let i=0;i<64;i++) {
      c.fillStyle = i%3 ? '#eae4c81b' : '#38251425'
      c.fillRect(0,i/40,6.4,0.015)
    }
    for (const y of [0,1.53]) {
      c.fillStyle = '#cfcaca'
      c.fillRect(0,y,6.4,0.07)
    }
    for (const y of [0.11,0.38,1.21,1.46]) {
      c.fillStyle = '#674834'
      c.fillRect(0,y,6.4,0.024)
    }
  })
}

function front(c) {
  for (const [name, pins] of Object.entries(headers)) {
    const s = name === 'CN3' ? 1 : -1
    pins.forEach(([label,,silk], i) => {
      const space = [3,4,5,12,13].includes(i) ? 0.995 : 1.62
      const edge = s > 0 && (i === 3 || i === 4) ? 6.23 : 6.54
      text(c,silk || label,pitch*i, s * (edge - space/2), 0.77, turn, space)
    })
    text(c,name,s > 0 ? -1.67 : 1.31,s*7.7,0.49,turn,1.77)
    box(c,0,s*row,1.91,1.91)
    dot(c,1.14,s*8.64,0.14,blue)
  }
  shade(c,-6.21,0,5.2,7.45)
  text(c,'CN1',-7.85,-4.57,0.63,0)
  text(c,'CN2',-7.5,-6.01,0.59,0)
  box(c,...swd[0],1.85,1.85)
  st(c,3.56,2.52,4.37)
  for (const [ref,[x,z]] of Object.entries(leds)) {
    const first = ref === 'LD1'
    box(c,x,z,first ? 3.22 : 2.83,first ? 3.13 : 1.45,0.135)
    shade(c,x,z,first ? 2.65 : 1.96,first ? 2.48 : 0.88)
    text(c,ref,first ? -4.44 : x,first ? 7.31 : z + Math.sign(z)*1.96,0.79)
  }
  for (const [x,z,w,h] of [[-1.83,3.4,2.05,3.16],[2.9,-1.43,1.93,3.13],
    [10,0,5,4.2],[23,0,7.15,7.15],[32.18,1.04,1.67,3.27],[32.28,-3.4,2.96,2.93],[40.12,0,2.44,5.02]]) {
    shade(c,x,z,w,h)
  }
  box(c,23,0,7.37,7.37)
  dot(c,18.98,4.04,0.21,blue)
  dot(c,7.28,3.5,0.18,blue)
  for (const [str,x,z,size,angle,max] of [
    ['D1',-1.86,1.48,0.56,0],['R1 R2',-3.05,6.96,0.45,0],['Q1',2.96,-3.62,0.61],
    ['R5',1.36,-2.12,0.49],['R6 R7',5.04,-2.02,0.46,0],['SB5',5.3,3.32,0.54],
    ['C2',5.33,0.11,0.54],['C3',5.13,-1.19,0.49,0],['U1',9.97,3.97,0.64,0],
    ['R10',11.92,-4.76,0.56],['R11 R13 R15 C7',12.9,0,0.53,turn,8.9],
    ['R12 R14 C6 C8',15.91,0,0.59,turn,8.96],['C9',17.25,3.07,0.54,0],
    ['C10',17.36,-2.04,0.53,0],['U2',18.5,4.89,0.68,0],
    ['SB6',30.74,3.85,0.52],['SB8',30.74,2.47,0.5],['X1',33.59,1.19,0.53],
    ['C11',33.41,3.81,0.57],['C12',34.25,-3.18,0.39],['C13 C14',36.11,0.78,0.61],
    ['C15 C16',30.73,-0.84,0.47,turn,2.32],['U3',36.52,-3.18,0.67],
    ['B1',37.66,0,0.78],['NUCLEO',-2.84,8.64,0.59,0],
  ]) text(c,str,x,z,size,angle,max)
}

function back(c) {
  for (const s of [-1,1]) {
    box(c,17.78,s*row,38.52,2.85,0.13)
    text(c,s === -1 ? 'CN3' : 'CN4',s<0 ? -2.07 : 38.05,s*row,0.82)
  }
  text(c,'www.st.com/stm32nucleo',9.76,-5.54,1.04,0,16.55,blue,400)
  text(c,'Nucleo',2.55,0,1.16,turn,3.98,blue,400)
  text(c,'MB1180',31.33,5.73,0.72,0)
  text(c,'Rev C',16.93,-0.33,0.64)
  c.save()
  c.translate(-0.55,0)
  c.rotate(-Math.PI/2)
  c.lineWidth = 0.54
  c.lineCap = 'round'
  c.strokeStyle = blue
  for (let i=0;i<2;i++) {
    c.beginPath()
    c.moveTo(-1.54,-0.65)
    c.lineTo(-1.54,0.17)
    c.bezierCurveTo(-1.54,1.68,0,1.71,0,0)
    c.bezierCurveTo(0,-1.71,1.54,-1.68,1.54,-0.17)
    c.lineTo(1.54,0.65)
    c.stroke()
    dot(c,-1.54,-0.75,0.43,blue)
    dot(c,1.54,0.75,0.43,blue)
    c.rotate(Math.PI/2)
  }
  c.restore()
  for (const [x,z,w,h] of [[8.25,0,7.22,7.22],[-7.02,0,1.96,3],[14.43,0,2.68,3.65],
    [29.45,0,3.76,6.6],[24.17,-0.34,3.18,1.71],[33.12,-3.61,3.18,1.71],[39.69,0,2.48,5]]) {
    shade(c,x,z,w,h)
  }
  box(c,8.25,0,7.48,7.48)
  for (const [str,x,z,angle] of [
    ['R17',-7.69,-5.05],['R18',-6.29,-5.05],['R19',-4.79,-5.05],['U4',-7.09,2.44],
    ['C17',-2.79,-2.28,0],['SB2',0,-5.52,0],['R20',1.28,-3.42],['U5',4.17,4.64,0],
    ['X2',14.39,2.24,0],['C26',15.15,-3.54],['C27',14.47,4.39],['SB15',22.17,-0.43],
    ['SB16 SB18',18.47,4.77,0],['U6',29.47,-4.39,0],['JP1',38.3,3.44,0],['IDD',38.3,-3.44,0],
  ]) text(c,str,x,z,0.68,angle)
}

export function pcbPrint(backSide) {
  return print(backSide ? 'MB1180 B' : 'MB1180 A', length, width, 4096, c => {
    mask(c,backSide)
    if (backSide) back(c)
    else front(c)
  })
}

export function chipPrint(part) {
  const sticker = part === 'L011K4'
  return print(part,sticker ? 4.33 : 7, sticker ? 6.92 : 7, 1024, c => {
    if (sticker) {
      c.fillStyle = '#fffefa'
      c.fillRect(0,0,4.33,6.92)
      text(c,part,2.18,3.46,1.46,turn,5.58,'#29252b',500)
      return
    }
    const ink = '#68645b'
    c.fillStyle = '#232328'
    c.fillRect(0,0,7,7)
    c.translate(3.5,3.5)
    dot(c,-2.68,2.68,0.34,'#1d1d20')
    dot(c,-2.65,2.7,0.259,'#373738')
    st(c,0.94,1.87,1.74,ink)
    for (const [line,x,z,size,max] of [[part,-1.69,0,0.83,5.68],['ARM®  Y',-0.8,0.26,0.77,5],
      ['99C6R  VQ',0.01,-0.13,0.69,5],['CHN',0.93,-0.84,0.63,2.16],['MYS  648',1.83,0.64,0.59,3.91],
      ['e3',1.72,-1.82,0.56,1]]) text(c,line,x,z,size,turn,max,ink,400)
    c.strokeStyle = ink
    c.lineWidth = 0.057
    c.beginPath()
    c.arc(1.72,-1.82,0.56,0,2*Math.PI)
    c.stroke()
  })
}

export function markPrint(label) {
  return print(label,2,1,256,c => {
    text(c,label,1,0.5,0.82,0,1.82,'#c2bcae',500)
  })
}
