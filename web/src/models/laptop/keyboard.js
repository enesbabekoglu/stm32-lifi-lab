import * as T from 'three'
import { material, mesh, shell, slab, canvasMap, up } from './geometry.js'

const pitch = 18.5
const number = [
  '" é',
  '1 !',
  "2 ' £",
  '3 ^ #',
  '4 + $',
  '5 % ½',
  '6 &',
  '7 / {',
  '8 ( [',
  '9 ) ]',
  '0 = }',
  '* ? \\',
  '- _ |',
]
const rows = [
  ['Esc', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', 'Del', 'Power'],
  [...number, ['Backspace', 2]],
  [['Tab', 1.5], ...'QWERTYUIOPĞÜ', ['Enter', 1.5]],
  [['Caps Lock', 1.75], ...'ASDFGHJKLŞİ', ', ;'],
  [['Shift', 1.25], '< >', ...'ZXCVBNMÖÇ', '. :', ['Shift', 2.75]],
  [
    ['Ctrl', 1.25],
    'Fn',
    'Start',
    ['Alt', 1.25],
    ['Space', 5.5],
    'AltGr',
    'Ctrl',
    'ArrowLeft',
    'ArrowUp',
    'ArrowRight',
  ],
]
const symbols = {
  Backspace: '⌫',
  Tab: '⇥',
  Enter: '↵',
  Shift: '⇧',
  Start: '◇',
  ArrowUp: '▲',
  ArrowDown: '▼',
  ArrowLeft: '◀',
  ArrowRight: '▶',
  Space: '',
  Power: '⏻',
}
const fn = [
  '',
  '☼',
  '☀',
  'M-2 -1 H-1 L.5 -2.3 V2.3 L-1 1 H-2Z M1.5 -.9 L3 .9 M3 -.9 L1.5 .9',
  'M-2 -1 H-1 L.5 -2.3 V2.3 L-1 1 H-2Z M1.4 -1 Q2.4 0 1.4 1',
  'M-2 -1 H-1 L.5 -2.3 V2.3 L-1 1 H-2Z M1.4 -1 Q2.4 0 1.4 1 M2.3 -1.8 Q4 0 2.3 1.8',
  'M-2 -2 V2 M1.5 -2 L-1.5 0 L1.5 2Z',
  'M-2 -2 L.5 0 L-2 2Z M1.3 -2 V2 M2.2 -2 V2',
  'M2 -2 V2 M-1.5 -2 L1.5 0 L-1.5 2Z',
  'M-2 -1 Q0 -3 2 -1 M-1.3 0 Q0 -1.2 1.3 0 M-.5 1 Q0 .5 .5 1 M0 2 h.1',
  'M-2.6 -1.8 H2.6 V1.4 H-2.6 Z M0 1.4 V2.3 M-1.4 2.3 H1.4',
  'Ins',
  'PrtSc',
]

function legend(c, name, width) {
  function draw(text, size, x = 0, y = 0) {
    c.font = '500 ' + size * 100 + 'px Arial, sans-serif'
    c.save()
    c.translate(x, y)
    c.scale(0.01, 0.01)
    c.fillText(text, 0, 0)
    c.restore()
  }
  if (/^F\d/.test(name)) {
    draw(name, 2.55, 3.4, 1.6)
    const icon = fn[+name.slice(1)]
    if (icon.startsWith('M')) {
      c.translate(-3.7, -1.5)
      c.strokeStyle = c.fillStyle
      c.lineWidth = 0.34
      c.lineJoin = c.lineCap = 'round'
      c.stroke(new Path2D(icon))
    } else draw(icon, name.length > 2 ? 2.15 : 4.5, -3.7, -1.5)
  } else if (name in symbols) {
    draw(symbols[name], name.startsWith('Arrow') ? 3.2 : 5.3, name === 'Shift' ? -width / 2 + 6 : 0)
  } else if (name[1] === ' ') {
    const [base, shift, alt] = name.split(' ')
    draw(base, 4, -3, 3)
    draw(shift, 3.7, -3, -3)
    if (alt) draw(alt, 3, 3.5, 3)
  } else {
    if (name === 'İ') {
      draw('I', 4.9, 0, 0.4)
      c.fillRect(-0.31, -2.93, 0.62, 0.62)
    } else draw(name, name.length === 1 ? 4.9 : 3.05)
    const alt = { Q: '@', E: '€', T: '₺', Ü: '~', İ: '´' }[name]
    if (alt) draw(alt, 2.6, 4.7, 4.6)
  }
}

// The ISO return key occupies 1.5u above and 1.25u below.
function enterRing(d) {
  const x = 12.65 - d,
    y = 17.775 - d,
    step = 4.625,
    r = 1.8 - d
  const pts = []
  for (const [cx, cy, start, dir, b] of [
    [x - r, y - r, 0, 1, r],
    [-x + r, y - r, 1, 1, r],
    [-x + r, 1.225 + d + r, 2, 1, r],
    [-x + step - 1 - d, 0.225, 1, -1, 1 + d],
    [-x + step + r, -y + r, 2, 1, r],
    [x - r, -y + r, 3, 1, r],
  ]) {
    for (let i = 0; i <= 6; i++) {
      const a = ((start + (dir * i) / 6) * Math.PI) / 2
      pts.push(new T.Vector2(cx + b * Math.cos(a), cy + b * Math.sin(a)))
    }
  }
  return pts
}

export function keyboard(base, dark, steel) {
  const keys = new T.Group()
  keys.name = 'Türkçe Q'
  base.add(keys)
  const map = canvasMap(4096, 1664),
    c = map.image.getContext('2d')
  c.fillStyle = '#181a1f'
  c.fillRect(0, 0, 4096, 1664)
  c.translate(2048, 1280)
  c.scale(14, 14)
  c.fillStyle = '#f7f8fa'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const plastic = material(0xffffff, 0, 0.49, { map })
  const caps = []
  function add(label, x, z, w, h) {
    const id = label[1] === ' ' ? label[0] : label
    const enter = id === 'Enter'
    c.save()
    c.translate(x, z)
    legend(c, label, w)
    c.restore()
    const opts = { steps: 5, ring: enter ? enterRing : undefined }
    const geo = shell(
      w,
      h,
      1.85,
      [
        [0, 0.14],
        [0.17, 0],
        [1.51, 0.21],
        [1.76, 0.32],
        [1.92, 0.5],
        [1.98, 0.74],
      ],
      opts,
    )
    const { position, uv } = geo.attributes
    for (let i = 0; i < position.count; i++) {
      const top = position.getZ(i) > 1.95
      uv.setXY(
        i,
        top ? 0.5 + ((position.getX(i) + x) * 14) / 4096 : 0.005,
        top ? 1 - (1280 + (z - position.getY(i)) * 14) / 1664 : 0.995,
      )
    }
    const key = mesh(keys, id, geo, plastic, x, 10.39, z, up)
    if (id === 'Shift' && x > 0) key.name = 'ShiftRight'
    if (id === 'Ctrl' && x > 0) key.name = 'CtrlRight'
    caps.push(key)
    const gap = enter
      ? shell(
          w,
          h,
          2,
          [
            [0, -0.3],
            [0.12, -0.3],
          ],
          opts,
        )
      : slab(w + 0.72, h + 0.72, 0.12, 2.13, 0.045, 4)
    mesh(base, 'Tuş yuvaları', gap, dark, x, 10.53, z, up)
    if (id === 'F' || id === 'J')
      mesh(key, 'Dokunsal işaret', slab(3.7, 0.5, 0.18, 0.24, 0.08), steel, 0, -5.95, 1.97)
  }
  rows.forEach((row, i) => {
    let left = -7.5 * pitch
    for (const entry of row) {
      const [label, u] = Array.isArray(entry) ? entry : [entry, 1]
      const x = left + (u * pitch) / 2,
        z = i === 0 ? -76.7 : -60 + (i - 1) * 19
      left += u * pitch
      if (label === 'ArrowUp') {
        add(label, x, z - 4.75, 16.15, 7.65)
        add('ArrowDown', x, z + 4.75, 16.15, 7.65)
      } else add(label, x, z + (label === 'Enter' ? 9.5 : 0), u * pitch - 2.35, i === 0 ? 11.45 : 16.55)
    }
  })
  const chords = new Map()
  for (const label of [...number, '< >', ', ;', '. :']) {
    const [base, shifted, alt] = label.split(' ')
    chords.set(shifted, ['Shift', base])
    if (alt) chords.set(alt, ['AltGr', base])
  }
  for (const [symbol, letter] of Object.entries({ '@': 'Q', '€': 'E', '₺': 'T', '~': 'Ü', '´': 'İ' })) {
    chords.set(symbol, ['AltGr', letter])
  }
  return (list) => {
    const down = new Set()
    for (const key of list) {
      if (!key) continue
      if (chords.has(key)) {
        for (const part of chords.get(key)) down.add(part)
        continue
      }
      if (/^[A-ZÇĞİÖŞÜ]$/.test(key)) down.add('Shift')
      const control = { ' ': 'Space', '\n': 'Enter', '\r': 'Enter', '\t': 'Tab', '\b': 'Backspace' }[key]
      down.add(control ?? (key.length === 1 ? key.toLocaleUpperCase('tr') : key))
    }
    for (const key of caps) key.position.y = down.has(key.name) ? 9.39 : 10.39
  }
}

export function typingAt(text, t0, charsPerSecond, t, seed = 1) {
  const letters = Array.from(text)
  let elapsed = (t - t0) * charsPerSecond,
    count = 0,
    keyDown = null
  for (const ch of letters) {
    if (elapsed < 0) break
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    keyDown = elapsed < Math.min(0.54, 0.095 * charsPerSecond) ? ch : null
    count++
    elapsed -= 0.87 + (seed / 4294967296) * 0.26
  }
  return { shown: letters.slice(0, count).join(''), keyDown }
}
