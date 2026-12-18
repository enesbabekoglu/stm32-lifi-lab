import * as T from 'three'
import {
  group,
  mat,
  box,
  turn,
  disc,
  rim,
  rect,
  solid,
  print,
  label,
  ink,
  patch,
  screw,
  palette,
  batch,
  cleanup,
} from './parts.js'
import { scopeLeads } from './probes.js'
import { screen } from './screen.js'

function housing(p, c) {
  const shell = mat(0xaaaab1, 0.62),
    plastic = mat(0x82848a, 0.57)
  box(p, shell, 0, 77, -11, 315, 133, 88, 4.4, 4)
  box(p, c.rubber, 0, 78, 32.5, 315, 134, 2.2, 0.9)
  box(p, c.panel, 0, 80, 42, 318, 140, 20, 3.9, 5)
  // Raised top with two recesses for the handle pivots.
  for (const [x, w] of [
    [-114, 80],
    [0, 99],
    [114, 80],
  ]) {
    box(p, shell, x, 141.7, -9, w, 16, 80, 3, 3)
    for (let i = -5; i <= 5; i++) {
      box(p, plastic, x, 149.69, -9 + i * 5, w * 0.68, 0.28, 2, 0.12)
      box(p, c.black, x, 149.84, -9 + i * 5, w * 0.68 - 0.9, 0.11, 1.43, 0.05)
    }
  }
  const feet = []
  const handle = group(p, 'Taşıma kolu', 0, 140, -7)
  const shape = new T.Shape()
  shape.moveTo(-71, -3)
  shape.lineTo(-73, 46)
  shape.quadraticCurveTo(0, 55, 73, 46)
  shape.lineTo(71, -3)
  shape.lineTo(54, -3)
  shape.lineTo(52, 29)
  shape.quadraticCurveTo(52, 35, 45, 35)
  shape.quadraticCurveTo(0, 31, -45, 35)
  shape.quadraticCurveTo(-52, 35, -52, 29)
  shape.lineTo(-54, -3)
  shape.closePath()
  const grip = mat(0xa3a3ab)
  solid(handle, grip, 0, 0, -4, shape, 11, 1.1)
  // Open rear webbing and ribs in the injection-moulded carrying handle.
  const inner = new T.Shape()
  inner.moveTo(-69, 0)
  inner.lineTo(-70, 43)
  inner.quadraticCurveTo(0, 52, 70, 43)
  inner.lineTo(69, 0)
  inner.lineTo(57, 0)
  inner.lineTo(55, 30)
  inner.quadraticCurveTo(55, 38, 46, 38)
  inner.quadraticCurveTo(0, 34, -46, 38)
  inner.quadraticCurveTo(-55, 38, -55, 30)
  inner.lineTo(-57, 0)
  inner.closePath()
  // Keep the inner profile closed above the ends of the U.
  shape.holes.push(inner)
  solid(handle, grip, 0, 0, -8, shape, 4.5, 0.43)
  for (let i = -6; i <= 6; i++) box(handle, grip, i * 7.8, 41.8 - 0.038 * i * i, -6, 1.3, 11.5, 4, 0.32)
  for (const s of [-1, 1]) for (const y of [12, 27]) box(handle, grip, s * 63, y, -6, 15, 1.5, 4)
  batch(handle)
  for (const s of [-1, 1]) {
    const side = group(p, 'Havalandırma', 157.46 * s, 87, 4)
    side.rotation.y = (s * Math.PI) / 2
    // Through-slots in a thin outer skin, backed by the dark inner casing.
    const skin = rect(49, 59, 2)
    box(side, c.void, 0, 0, 0.15, 47, 57, 0.14, 0.06)
    for (let row = 0; row < 9; row++) {
      const n = row === 0 || row === 8 ? 2 : row % 2 ? 3 : 4
      for (let i = 0; i < n; i++) {
        const u = (i - (n - 1) / 2) * 11.6,
          v = 26 - 6.5 * row
        const hole = new T.Path()
        hole.absarc(u + 3, v, 1.51, -Math.PI / 2, Math.PI / 2, false)
        hole.absarc(u - 3, v, 1.51, Math.PI / 2, Math.PI * 1.5, false)
        hole.closePath()
        skin.holes.push(hole)
      }
    }
    const screen = new T.ExtrudeGeometry(skin, { depth: 0.94, curveSegments: 3, bevelEnabled: false })
    const grill = new T.Mesh(screen, shell)
    grill.position.z = 0.23
    side.add(grill)
    for (const z of [-38, 37]) {
      const foot = group(p, 'Ayak', s * 122, 0, z)
      box(foot, c.key, 0, 7, 0, 40, 11.6, 25, 1.65, 2)
      box(foot, c.rubber, 0, 1.1, 0, 35, 2.2, 21, 0.97)
      if (z > 0) {
        const hinge = group(foot, 'Ön destek', 0, 5, -1)
        box(hinge, c.black, 0, 0, -11, 21, 6, 28, 1)
        disc(hinge, c.key, -12, 0, 0, 4.6, 24).rotation.y = Math.PI / 2
        box(hinge, c.rubber, 0, -2.9, -21, 20, 2, 7, 0.6)
        feet.push(hinge)
      }
    }
  }
  const back = group(p, 'Arka panel', 0, 77, -54.99)
  back.rotation.y = Math.PI
  for (const x of [-138, 138]) {
    box(back, plastic, x, 52, 0.48, 8, 15, 4, 1)
    for (const y of [-51, 40]) screw(back, c, x, y, 0.2, 2.7)
  }
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 5; j++)
      box(back, c.black, -91 + j * 23 + (i % 2) * 10, -33 - i * 8, 0.05, 18, 2.6, 0.33)
  box(back, plastic, 132, 4, 0, 42, 65, 2, 1)
  box(back, c.black, 132, 4, 1.16, 30, 35, 3, 1.4)
  box(back, c.void, 132, 4, 2.86, 24, 28, 1.3, 0.62)
  for (const s of [-1, 0, 1]) box(back, c.chrome, 132 + s * 6.6, s === 0 ? 12 : 0, 6, 2, 5, 6)
  box(back, c.chrome, 64, -49, 0.33, 13, 12, 3)
  box(back, c.void, 64, -49, 1.8, 11.4, 10, 1)
  box(back, c.white, 64, -49, 2, 6, 4, 1)
  print(
    back,
    0,
    6,
    0.2,
    104,
    61,
    1024,
    (g) => {
      const color = '#292e36'
      label(g, '⚠   WARNING          CE', 52, 11, 8, color)
      ;['Hazardous voltage inside.', 'Do not remove the cover', 'unless by qualified personnel.'].forEach(
        (s, i) => label(g, s, 52, 23 + i * 6, 5.2, color),
      )
      label(g, '100 – 240 V~    50 / 60 Hz', 52, 47, 4, color)
      label(g, '50 W MAX', 52, 54, 4, color)
    },
    '#858d9a',
  )
  print(back, 80, -49, 0.26, 17, 8, 160, (g) => label(g, 'USB', 8.5, 4, 5, '#323643'))
  return { feet, handle }
}

// Fluted radial section, rounded shoulders and a moulded index line.
function encoder(p, c, x, y, r) {
  const k = group(p, 'Enkoder', x, y, 55.1)
  disc(k, c.void, 0, 0, 0, r + 0.29, 1, 0.18, 32)
  const z = r > 7 ? 16 : 14
  const o = turn(
    k,
    c.key,
    0,
    0,
    0,
    [
      [0.6, r - 0.4],
      [1.4, r],
      [z - 1, r],
      [z - 0.35, r - 0.32],
      [z, r - 0.95],
      [z, 0],
    ],
    60,
  )
  const pos = o.geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    if (Math.floor(i / 6) % 5 === 0 && pos.getZ(i) < z - 0.7) {
      pos.setX(i, pos.getX(i) * 0.934)
      pos.setY(i, pos.getY(i) * 0.934)
    }
  }
  o.geometry.computeVertexNormals()
  disc(k, c.dial, 0, 0, z - 0.08, r - 1, 0.23, 0.1, 32)
  box(k, c.panel, 0, r - 1.5, z + 0.13, 0.52, 2, 0.21, 0.1)
  batch(k)
  return k
}

function silk(g) {
  // Panel dimensions in mm, y measured down from the upper edge.
  const w = '#f2f2f5',
    border = '#b4b6bf'
  const t = (s, x, y, h = 2.45, max = 30) => label(g, s, x, y, h, w, max)
  const stroke = (path, width = 0.32) => ink(g, path, w, width)
  patch(g, 2, 38, 64, 63, 1.2, '#35363e')
  patch(g, 67, 38, 32, 63, 1.2, '#464750', border, 0.22)
  patch(g, 100, 18, 19, 54, 1, '#3b3b43')
  patch(g, 100, 73, 19, 28, 1, null, border, 0.22)
  t('V0', 14, 4, 2.9)
  t('MENU', 23.7, 14, 2.2)
  stroke('M33 5 H28 V20 H33', 0.85)
  for (const [i, s] of ['DEFAULT SETUP', 'HELP', 'SAVE TO USB', 'DECODE'].entries())
    t(s, 17 + 22 * i, 27, 2.32, 20)
  t('VERTICAL', 34, 40.8, 3.14)
  stroke('M8 41 H22 M46 41 H60', 0.76)
  t('HORIZONTAL', 83, 41, 2.98)
  t('TRIGGER', 109.5, 22.2, 3.06)
  t('LEVEL', 109.5, 25.8)
  for (const x of [17, 50, 83]) {
    t('POSITION', x, 44.8, 2.2)
    t(x === 83 ? 'SEC/DIV' : 'VOLTS/DIV', x, 78.7, 2.3)
    const dir = x === 17 ? -1 : 1
    g.save()
    g.translate(x, 0)
    g.scale(dir, 1)
    stroke('M6 59 Q10 53 6 47 M6 49 V47 H8 M6 57 V59 H8 M9 95 Q14 88 9 82 M9 84 V82 H11 M9 93 V95 H11')
    g.restore()
    t('∿', x + dir * 11, 80, 5.2)
    t('∿', x + dir * 11, 98, 4)
    if (x !== 83) {
      t('▲', x + dir * 11, 47, 5)
      t('▼', x + dir * 11, 58, 5)
    }
  }
  for (const [x, y] of [
    [34, 50],
    [72, 50],
    [72, 91],
    [117, 37],
    [23, 6],
  ]) {
    g.save()
    g.translate(x, y)
    stroke(
      'M-2 1.8 H2 M-1.4 1.6 L-1.8 .2 Q-2 -.4 -1.4 -.2 L-.8 .3 V-1.8 Q-.4 -2.5 0 -1.8 V-.7 L1.5 -.4 L1.2 1.6 M-1.6 -2.4 H.8 M-.4 -3.4 V-2.4',
      0.21,
    )
    g.restore()
    t(x === 72 && y === 91 ? 'ZOOM' : '0', x, y + 4.2, 2.3)
  }
  t('◀', 72, 59, 4.6)
  t('▶', 94, 59, 4.6)
  t('SOURCE', 109.5, 96, 2.7)
  t('CH1', 17, 104.6, 4.3)
  t('CH2', 50, 104.6, 4.3)
  t('EXT TRIG', 84, 104.6, 3.75)
  t('300V', 33.5, 104, 2.46)
  t('CAT II', 33.5, 107.4, 2.36)
  t('⚠', 33.5, 122.5, 5)
  stroke(
    'M33.5 109 V113 M32 111 A2.4 2.4 0 1 0 35 111 M33.5 115.3 V117 M31 117 H36 M32 118 H35 M33 119 H34 M113 118 H116 V123 H114 M116 123 H118 M115 124 H117',
  )
  t('2V@1kHz ⎍', 110, 106, 2.6, 19)
}

function bnc(p, c, x, y, color) {
  const j = group(p, 'BNC', x, y, 55.2)
  if (color) disc(j, mat(color, 0.36), 0, 0, 0, 7.7, 0.84, 0.23, 48)
  disc(j, c.steel, 0, 0, 0.46, 5.6, 2.4, 0.33, 40)
  turn(
    j,
    c.chrome,
    0,
    0,
    2.7,
    [
      [0, 5.4],
      [0.3, 5.4],
      [0.55, 4.75],
      [9.6, 4.75],
      [9.9, 4.55],
      [9.9, 4.18],
      [9.66, 4.02],
      [0, 4.02],
    ],
    48,
  )
  for (const s of [-1, 1]) disc(j, c.chrome, s * 4.48, 0, 8, 1, 1.32, 0.14, 20).rotation.y = (s * Math.PI) / 2
  disc(j, c.white, 0, 0, 2.7, 4.04, 6.45)
  disc(j, c.brass, 0, 0, 9, 1.54, 0.72)
  disc(j, c.void, 0, 0, 9.71, 0.81, 0.12)
  return j.position.clone()
}
function terminal(p, c, y, round) {
  box(p, c.black, 142, y, 55.9, 5.4, 6, 1.3)
  const lug = group(p, 'Kalibrasyon', 142, y, 56.4)
  lug.rotation.y = Math.PI / 2
  if (round)
    turn(
      lug,
      c.chrome,
      -4,
      0,
      -0.36,
      [
        [0, 1.4],
        [0, 2.46],
        [0.72, 2.46],
        [0.72, 1.4],
        [0, 1.4],
      ],
      26,
    )
  else rim(lug, c.chrome, -4, 0, -0.32, 5, 5, 0.5, 0.64, 0.74, 0.1)
  box(lug, c.chrome, -1, 0, 0, 2.65, 4, 0.68)
}

export function createOscilloscope() {
  const body = group(null, 'DSO · 100 MHz'),
    p = group(body, 'Gövde')
  const c = { ...palette(), panel: mat(0x53545e, 0.49), key: mat(0x34353d, 0.49), dial: mat(0x41424a, 0.54) }
  const { feet, handle } = housing(p, c)
  const gray = mat(0xdce1e8, 0.45),
    green = mat(0x1dcf35, 0.39, 0, { emissive: 0x098211 }),
    yellow = mat(0xffac0f, 0.39)
  const keys = {},
    encoders = {}
  function button(name, x, y, w, h, txt, m = c.key, round = false, z = 55.1) {
    const key = group(body, name, x, y, z)
    keys[name] = key
    key.userData.z = z
    if (round) {
      disc(p, c.black, x, y, z - 0.05, h * 0.59, 0.58, 0.16, 28).scale.x = w / h
      disc(key, m, 0, 0, 0, h * 0.5, 3.4, 0.62, 32).scale.x = w / h
    } else {
      box(p, c.black, x, y, z + 0.19, w + 0.66, h + 0.66, 0.6, 0.29)
      box(key, m, 0, 0, 1.5, w, h, 3.4, 1, 2)
    }
    if (txt)
      print(key, 0, 0, round ? 3.52 : 3.32, w * 0.96, h * 0.88, 256, (g) => {
        const rows = txt.split('|')
        rows.forEach((s, i) =>
          label(
            g,
            s,
            w * 0.48,
            h * 0.44 + (i - (rows.length - 1) * 0.5) * 2.55,
            round ? 3.9 : 2.34,
            m === c.key ? '#f4f5f8' : '#1e2028',
            w * 0.83,
          ),
        )
      })
  }
  // Left bezel, inclined reveal around the glass, lower power and USB panels.
  rim(p, c.panel, -69, 80, 51.6, 159, 98, 1.9, 3.2, 2.65, 1.25)
  box(p, c.void, -69, 80, 52.18, 155, 94, 0.46, 0.21)
  const renderScreen = screen(p, c, -69, 80, 52.8)
  function setScreen(state) {
    renderScreen(state)
    for (const ch of [1, 2]) {
      leads.switches[ch].position.z = state?.channels?.[ch - 1]?.probe === 1 ? -6 : 0
    }
    const running = state?.run !== false
    green.color.setHex(running ? 0x1dcf35 : 0xec4424)
    green.emissive.setHex(running ? 0x098211 : 0x861208)
  }
  print(p, -69, 140.2, 52.17, 161, 9.6, 2048, (g) => {
    patch(g, 0, 0, 161, 9.6, 1.4, '#34353d')
    patch(g, 0, 0, 31, 9.6, [1.4, 0, 0, 1.4], '#e6e9ec')
    label(g, 'DSO', 15.5, 5, 7.6, '#253353')
    label(g, 'DIGITAL STORAGE OSCILLOSCOPE', 76.5, 5, 4.4, undefined, 85)
    label(g, '2CH   100MHz   1GSa/s', 140, 5, 3.6, undefined, 38)
  })
  print(p, 21.3, 82, 52.09, 15, 111, 256, (g) => {
    label(g, 'MENU', 7.5, 2, 2.8)
    label(g, 'ON/OFF', 7.5, 4.9, 2.55)
    label(g, 'MODE', 7.5, 109, 2.62)
    for (let i = 0; i < 5; i++) ink(g, 'M0 ' + (25 + 15 * i) + ' l5 -1', '#34353b', 0.31)
  })
  for (let i = 0; i < 7; i++)
    button('F' + i, 21, 128 - i * 14.6, i && i < 6 ? 11.9 : 7.6, 7.45, 'F' + i, c.key, true, 52.13)
  box(p, c.black, -82, 25, 52.36, 120, 17, 1.1, 0.52)
  box(p, c.panel, -82, 25, 52.96, 118.8, 16, 1.02, 0.49)
  box(p, c.void, -69, 21.45, 53.59, 13, 5.1, 0.46)
  rim(p, c.chrome, -69, 21.45, 53.59, 13.1, 5.4, 0.46, 0.81, 0.42, 0.1)
  box(p, c.white, -69, 20.32, 53.97, 11.9, 1.45, 0.53)
  for (let i = 0; i < 4; i++) box(p, c.brass, -72.8 + i * 2.55, 21, 54.08, 1, 0.18, 0.21, 0.08)
  print(p, -52, 23.65, 53.61, 54, 12, 1024, (g) => {
    ink(g, 'M6 10 Q1 10 1 8 V4 Q1 2 4 2 H6 M14 2 H16 Q19 2 19 4 V8 Q19 10 15 10', undefined, 0.74)
    label(g, 'USB', 10, 2.1, 3.04)
    label(g, 'FAST WAVEFORM CAPTURE', 37.5, 4.6, 2.7, undefined, 32)
    label(g, 'WVGA (800×480) TFT LCD', 37.5, 8, 2.64, undefined, 32)
  })
  rim(p, c.key, -133, 25, 53.1, 22, 15, 2, 1.34, 1, 0.34)
  button('power', -136, 25, 8.6, 8.6, '⏻', c.white, true, 53.55)

  box(p, c.black, 92, 81, 52.6, 124, 129.8, 1.53, 0.74)
  box(p, c.panel, 92, 81, 53.68, 123.1, 129, 2.7, 1.31, 2)
  print(p, 92, 81, 55.17, 122, 128, 2560, silk)
  const controls = [
    ['multi', 13.5, 13],
    ['ch1Position', 17, 53],
    ['ch2Position', 50, 53],
    ['horizontalPosition', 83, 53],
    ['ch1Volts', 17, 88],
    ['ch2Volts', 50, 88],
    ['time', 83, 88],
    ['triggerLevel', 109.5, 33],
  ]
  for (const [name, x, y] of controls) {
    const k = encoder(body, c, 31 + x, 145 - y, y === 88 ? 8.25 : 5.48)
    k.name = name
    encoders[name] = k
  }
  const push = (name, x, y, txt, m = c.key) => button(name, 31 + x, 145 - y, 11.25, 7.24, txt, m)
  ;['save', 'measure', 'acquire', 'utility', 'cursor', 'display'].forEach((n, i) =>
    push(n, 39 + (i % 3) * 16.8, i < 3 ? 7 : 19.6, i ? n.toUpperCase() : 'SAVE/|RECALL'),
  )
  ;['default', 'help', 'saveUSB', 'decode'].forEach((n, i) =>
    button(n, 48 + 22 * i, 112, 7, 7, null, c.key, true),
  )
  push('auto', 91, 7, 'AUTO|SET', gray)
  push('single', 91, 19.6, 'SINGLE|SEQ', gray)
  push('runStop', 109.5, 13.4, 'RUN|STOP', green)
  push('ch1', 17, 69, 'CH1|MENU', yellow)
  push('math', 33.5, 69, 'MATH|MENU', gray)
  push('ch2', 50, 69, 'CH2|MENU', gray)
  push('horizontal', 83, 69, 'HORIZ|MENU')
  push('trigger', 109.5, 53, 'TRIG|MENU')
  push('force', 109.5, 65, 'FORCE|TRIG')
  push('external', 109.5, 79, 'EXT|TRIG', gray)
  button('source', 140.5, 56, 7.5, 7.5, null, gray, true)
  const jacks = [bnc(p, c, 48, 31, 0xffd533), bnc(p, c, 81, 31, 0x95cc48)]
  bnc(p, c, 115, 31)
  terminal(p, c, 34, false)
  terminal(p, c, 26, true)
  batch(p, [handle, ...feet])
  const leads = scopeLeads(body, c, jacks)
  setScreen()
  return {
    group: body,
    feet,
    handle,
    setScreen,
    ...leads,
    buttons: Object.keys(keys),
    knobs: Object.keys(encoders),
    pressButton(name, depth = 1) {
      const k = keys[name]
      if (!k) throw new RangeError('Tuş: ' + name)
      k.position.z = k.userData.z - 1.75 * T.MathUtils.clamp(depth, 0, 1)
    },
    setKnob(name, angle) {
      if (!encoders[name]) throw new RangeError('Düğme: ' + name)
      encoders[name].rotation.z = angle
    },
    dispose: () => cleanup(body, leads.probes),
  }
}
