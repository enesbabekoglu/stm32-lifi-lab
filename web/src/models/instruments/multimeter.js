import * as T from 'three'
import {
  group,
  mat,
  box,
  turn,
  disc,
  ring,
  solid,
  rect,
  rim,
  canvas,
  label,
  ink,
  face,
  print,
  screw,
  palette,
  batch,
  cleanup,
} from './parts.js'
import { meterLeads } from './probes.js'

// Coordinates in the print master, origin at the selector spindle. Clockwise from OFF.
const ranges = [
  ['OFF', 0, 'OFF', 500, 314],
  ['ACV750', 18, '750', 567, 327],
  ['ACV200', 36, '200', 615, 349],
  ['DCA200u', 51, '200µ', 679, 395],
  ['DCA2000u', 66, '2000µ', 692, 440],
  ['DCA20m', 81, '20m', 697, 483],
  ['DCA200m', 96, '200m', 697, 536],
  ['DCA10A', 111, '10A', 688, 585],
  ['hFE', 128, 'hFE', 662, 630],
  ['square', 144],
  ['diode', 162],
  ['OHM200', 180, '200', 502, 706],
  ['OHM2000', 198, '2000', 436, 696],
  ['OHM20k', 216, '20k', 421, 673],
  ['OHM200k', 236, '200k', 326, 612],
  ['OHM2000k', 253, '2000k', 311, 578],
  ['DCV200m', 270, '200m', 311, 496],
  ['DCV2000m', 288, '2000m', 315, 439],
  ['DCV20', 306, '20', 339, 391],
  ['DCV200', 324, '200', 385, 351],
  ['DCV1000', 342, '1000', 431, 327],
]
const scale = 0.135,
  spindle = 61.4
function artwork(g) {
  g.scale(scale, scale)
  g.translate(-275, -285)
  const white = '#f0f1ee',
    green = '#36ae93',
    red = '#d13939'
  g.lineJoin = g.lineCap = 'round'
  const stroke = (p, c = white, w = 2.3) => ink(g, p, c, w)
  stroke('M461 360 L457 312 Q456 294 439 294 H300 Q282 294 282 311 V519 Q282 539 301 537 L341 534')
  stroke('M472 357 V311 Q472 294 488 294 H512 Q528 294 528 311 V357', red)
  stroke('M540 360 L543 311 Q544 294 562 294 H699 Q726 294 708 312 L612 395')
  stroke('M620 402 L699 329 Q718 313 718 340 V600 Q718 623 701 615 L642 584', green)
  stroke('M638 594 L700 627 Q722 645 700 645 H640 L615 621')
  stroke('M610 630 L630 652 V698 Q630 710 618 710 H606 Q598 710 593 699 L576 655', green)
  stroke('M569 660 L594 709 Q602 724 586 724 H549 Q538 724 536 713 L529 672', red)
  stroke(
    'M520 673 L525 712 Q527 724 513 724 H420 Q407 724 407 711 Q407 625 332 625 H301 Q282 625 282 606 V564 Q282 548 300 546 L341 543',
    green,
  )
  stroke(
    'M343 658 V637 H302 Q286 637 286 654 V780 Q286 795 303 795 H383 Q400 795 400 780 V710 Q400 637 343 637 M343 744 V795 M400 747 Q400 734 414 734 H622 Q636 734 636 720 V657 Q636 645 650 645',
  )
  const t = (s, x, y, h, w, c = white) => label(g, s, x, y, h, c, w, 700)
  for (const [key, a, s, x, y] of ranges) {
    const rad = (a * Math.PI) / 180
    g.fillStyle = white
    g.beginPath()
    g.arc(500 + 174 * Math.sin(rad), 512 - 174 * Math.cos(rad), 4.6, 0, 7)
    g.fill()
    if (s) t(s, x, y, 25, Math.min(s.length * 10, key === 'DCA200m' ? 34 : key === 'DCA2000u' ? 41 : 48))
  }
  t('DCV', 324, 319, 29, 60)
  t('ACV', 645, 317, 29, 60)
  t('DCA', 694, 356, 25, 43)
  t('Ω', 471, 710, 28, 18)
  stroke('M597 681 H603 V668 H611 V681 H619 V668 H625 M551 707 H574 M569 699 V715', white, 3.6)
  g.fill(new Path2D('M555 699 L569 707 L555 715Z'))
  stroke('M553 689 h2 M559 686 q3 4 0 8 M564 684 q5 6 0 12 M569 682 q7 8 0 16', white, 2.8)
  for (const s of [-1, 1]) {
    t(s < 0 ? 'NPN' : 'PNP', 343 + s * 28, 782, 23, 40)
    for (const [a, b, l] of [
      [21, 654, 'E'],
      [44, 679, 'B'],
      [44, 731, 'C'],
      [21, 758, 'E'],
    ])
      t(l, 343 + a * s, b, 15, 9)
  }
  for (const x of [448, 481]) {
    g.strokeStyle = white
    g.lineWidth = 6
    g.beginPath()
    g.arc(x, 780, 16, -1.42, -4.86, true)
    g.stroke()
  }
  stroke('M465 780 H479', white, 5)
  t('DT-830D', 354, 837, 29, 127)
  t('DIGITAL', 346, 874, 26, 107)
  t('MULTIMETER', 378, 906, 26, 172)
  t('10ADC', 601, 757, 24, 61)
  t('VΩmA', 600, 802, 24, 57)
  t('COM', 602, 887, 24, 45)
  t('10Amax', 562, 773, 15, 57)
  t('unfused', 562, 787, 15, 57)
  t('750VAC', 598, 828, 15, 51, red)
  t('1000VDC', 598, 843, 15, 53)
  t('200mAmax', 604, 858, 15, 69)
  t('500V max', 551, 907, 16, 66)
  stroke(
    'M521 784 V757 H568 M636 757 H648 L676 727 M550 808 V802 H568 M631 802 H650 M631 886 H649 M550 877 V886 M577 886 H495 V899 M482 899 H508 M487 906 H503 M491 913 H499 M521 886 V825',
  )
  stroke(
    'M521 792 L507 815 H536Z M550 844 L536 868 H564Z M521 800 v8 m0 3 v1 M550 852 v8 m0 3 v1 M553 815 l-6 10 h6 l-6 12',
    red,
    3,
  )
}

function lcd(p, c) {
  const y = 109.1,
    z = 12.29
  const { g, map } = canvas(480, 148, 1440)
  face(p, mat(0xffffff, 0.36, 0, { map }), 0, y, z, 48, 14.8, 'LCD')
  face(p, c.lens, 0, y, z + 0.34, 48, 14.8, 'Cam')
  const segments = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgecd', 'abc', 'abcdefg', 'abcdfg']
  const dark = '#141810'
  function bar(x, y, len, angle, on) {
    g.save()
    g.translate(x, y)
    g.rotate(angle)
    g.fillStyle = on ? dark : 'rgba(55,62,39,.047)'
    g.beginPath()
    g.moveTo(-len / 2, 0)
    g.lineTo(-len / 2 + 7, -7)
    g.lineTo(len / 2 - 7, -7)
    g.lineTo(len / 2, 0)
    g.lineTo(len / 2 - 7, 7)
    g.lineTo(-len / 2 + 7, 7)
    g.fill()
    g.restore()
  }
  return ({ text = '', hv = false, battery = false, buzzer = false } = {}) => {
    const bg = g.createLinearGradient(0, 0, 0, 148)
    bg.addColorStop(0, '#91957d')
    bg.addColorStop(0.19, '#b5b99e')
    bg.addColorStop(1, '#c8cbb0')
    g.fillStyle = bg
    g.fillRect(0, 0, 480, 148)
    const s = String(text).trim().replace('−', '-')
    const raw = s.replace(/[^0-9]/g, '')
    const over = s === '1' || s === 'OL' || +raw > 1999 || raw.length > 4
    const digits = over ? '1   ' : raw.padStart(4, ' ')
    if (hv) label(g, 'HV', 53, 25, 31, dark)
    if (battery) ink(g, 'M30 98 h46 v25 h-46Z M45 97 v-5 h14 v5 M37 111 h11 M58 111 h11 M63 106 v10', dark, 4)
    if (buzzer) ink(g, 'M91 101 q7 9 0 18 M98 96 q11 14 0 28 M106 91 q15 19 0 38', dark, 3)
    if (s.startsWith('-')) {
      g.fillStyle = dark
      g.fillRect(28, 68, 47, 12)
    }
    g.save()
    g.transform(1, 0, -0.072, 1, 7, 0)
    for (let i = 0; i < 4; i++) {
      const x = 102 + i * 103,
        lit = segments[digits[i]] || ''
      for (const [a, dx, dy, rot] of [
        ['a', 0, 16],
        ['b', 27, 45, 1],
        ['c', 27, 103, 1],
        ['d', 0, 132],
        ['e', -27, 103, 1],
        ['f', -27, 45, 1],
        ['g', 0, 74],
      ]) {
        if (i === 0 && a !== 'b' && a !== 'c') continue
        bar(x + dx, dy, rot ? 56 : 52, rot ? Math.PI / 2 : 0, lit.includes(a))
      }
      if (!over && s.includes('.') && i === 3 - s.split('.')[1].length) {
        g.fillStyle = dark
        g.fillRect(x + 45, 125, 14, 14)
      }
    }
    g.restore()
    map.needsUpdate = true
  }
}

function rear(p, c, shell) {
  const back = group(p, 'Arka kapak', 0, 0, -11.7)
  back.rotation.y = Math.PI
  box(back, c.void, 0, 25, 0, 53, 41, 1, 1)
  box(back, shell, 0, 25, 0.55, 52, 40, 1.1, 1)
  for (let i = 0; i < 5; i++) box(back, c.rubber, 0, 12 + i * 1.3, 1.14, 18, 0.68, 0.4)
  screw(back, c, 0, 40, 1.08, 2.35)
  box(back, c.black, 0, 83, 0, 41, 65, 1.1, 1)
  const stand = group(back, 'Katlanır ayak', 0, 112, 0.66)
  box(stand, shell, 0, -29, 0, 39.8, 62, 1.75, 0.84, 2)
  box(stand, c.rubber, 0, -59, 1, 34, 2, 0.6)
  for (const x of [-17, 17]) box(stand, c.rubber, x, 0, 0, 6, 3, 2.6, 1)
  print(
    stand,
    0,
    -25,
    0.9,
    31,
    27,
    768,
    (g) => {
      label(g, '⚠  WARNING', 15.5, 4, 3.8)
      ;['REMOVE ALL LEADS', 'BEFORE OPENING CASE', 'BATTERY   9V   6F22', 'FUSE   200mA / 250V'].forEach(
        (s, i) => label(g, s, 15.5, 10 + 4 * i, 2.1, undefined, 29),
      )
    },
    '#252527',
  )
  for (const x of [-28, 28]) {
    for (const y of [7, 118]) screw(back, c, x, y, 0.22, 2)
    for (const y of [15, 110]) box(back, c.rubber, x, y, 0.56, 6, 9, 1.7, 0.8)
  }
  batch(stand)
  return stand
}

export function createMultimeter() {
  const groupRoot = group(null, 'DT-830D'),
    p = group(groupRoot, 'Gövde'),
    c = palette()
  const shell = mat(0x39383a, 0.58),
    edge = mat(0x454446, 0.61)
  box(p, shell, 0, 63, -6.65, 69.4, 125.4, 10.4, 3.6, 4)
  box(p, c.black, 0, 63, -1.55, 69, 125, 0.98, 0.46)
  box(p, edge, 0, 63, 5.17, 70, 126, 13, 3.55, 5)
  rim(p, shell, 0, 63, 10.3, 66.7, 122.8, 3.8, 2.35, 1.37, 0.46)
  const stand = rear(p, c, shell)
  box(p, c.black, 0, 48, 11.39, 63.5, 89.7, 1.03, 0.42)
  box(p, shell, 0, 48, 11.8, 63, 89.2, 0.65, 0.32)
  print(p, 0, spindle + (512 - 607.5) * scale, 12.235, 450 * scale, 645 * scale, 2048, artwork)
  box(p, c.black, 0, 109.1, 11.52, 63.4, 28.5, 0.89, 0.4)
  rim(p, c.rubber, 0, 109.1, 11.77, 61.9, 27, 2.4, 1.2, 6.12, 0.41)
  for (let i = -19; i <= 19; i++) {
    for (const s of [-1, 1]) box(p, c.black, s * 28.86, 109.1 + i * 0.66, 12.99, 4.6, 0.36, 0.16, 0.06)
    if (Math.abs(i) > 15) box(p, c.black, 0, 109.1 + i * 0.66, 12.99, 54, 0.36, 0.16, 0.06)
  }
  rim(p, shell, 0, 109.1, 11.84, 51.6, 18.5, 1.7, 1.65, 1.35, 0.7)
  const setReading = lcd(p, c)
  const selector = group(groupRoot, 'Kademe', 0, spindle, 12.24)
  disc(p, c.void, 0, spindle, 12.16, 21.8, 0.55, 0.2, 96)
  ring(p, c.black, 0, spindle, 12.64, 21.15, 0.54, 96)
  turn(
    selector,
    c.black,
    0,
    0,
    0,
    [
      [0.2, 20.65],
      [1.05, 20.55],
      [1.6, 20],
      [2.7, 16],
      [2.9, 15],
      [2.9, 0],
    ],
    96,
  )
  disc(selector, mat(0x2a292c), 0, 0, 2.86, 15.48, 0.29, 0.14, 96)
  solid(selector, mat(0x333236), 0, 0, 1.63, rect(5.55, 37.4, 2.75), 7.1, 0.61)
  const arrow = new T.Shape()
  arrow.moveTo(-1.6, 13)
  arrow.lineTo(0, 17.35)
  arrow.lineTo(1.6, 13)
  arrow.closePath()
  solid(selector, mat(0x888689), 0, 0, 8.72, arrow, 0.25, 0.06)
  for (let i = 0; i < 3; i++) box(selector, edge, 0, -14 + i * 1.4, 8.74, 4.1, 0.5, 0.26)
  const socket = group(p, 'NPN / PNP', -157 * scale, spindle - 193 * scale, 12.2)
  disc(socket, c.void, 0, 0, 0, 5.45, 0.45)
  disc(socket, mat(0x124cc0), 0, 0, 0.3, 4.55, 0.84)
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4
    box(socket, c.void, Math.sin(a) * 2.62, Math.cos(a) * 2.62, 1.15, 0.86, 1.86, 0.11, 0.05).rotation.z = -a
  }
  const jacks = {}
  for (const [key, y] of [
    ['10ADC', 691],
    ['red', 782],
    ['black', 871],
  ]) {
    const jack = group(p, key, 181 * scale, spindle - (y - 512) * scale, 12.18)
    jacks[key] = jack.position.clone()
    disc(jack, c.void, 0, 0, 0, 4.56, 0.14)
    turn(
      jack,
      c.black,
      0,
      0,
      0,
      [
        [0, 4.48],
        [0.54, 4.2],
        [0.85, 3.69],
        [0.85, 2.45],
        [0.46, 2.04],
        [0, 2.04],
      ],
      48,
    )
    ring(jack, c.chrome, 0, 0, 0.34, 2.07, 0.13)
  }
  batch(p, [stand])
  const dials = ranges.map(([key, a]) => ({ key, angle: (-a * Math.PI) / 180 }))
  function setDial(key) {
    const d = dials.find((d) => d.key === key)
    if (!d) throw new RangeError('Kademe: ' + key)
    selector.rotation.z = d.angle
    if (key === 'OFF') setReading()
  }
  setDial('DCV20')
  setReading({ text: '3.30' })
  const leads = meterLeads(groupRoot, c, jacks)
  return {
    group: groupRoot,
    stand,
    dials,
    setDial,
    setReading,
    ...leads,
    dispose: () => cleanup(groupRoot, leads.probes),
  }
}
