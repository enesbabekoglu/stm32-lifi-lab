import { jumperName, headerPin } from '../ui/names.js'

export const grid = new Map()
for (let i = 1; i <= 30; i++) {
  for (const [j, row] of [...'abcdefghij'].entries()) {
    grid.set(i + row, {
      x: (i - 15.5) * 2.54,
      z: (j < 5 ? 5.5 - j : 3.5 - j) * 2.54,
      strip: i + (j < 5 ? 'a' : 'f'),
    })
  }
  if (i % 6)
    for (const [rail, z] of Object.entries({ 'F+': 23.11, 'F-GND': 20.57, 'B+': -20.57, 'B-GND': -23.11 })) {
      grid.set(rail + '@' + (i + 0.5), { x: (i - 15) * 2.54, z, strip: rail })
    }
}
export function nearest(x, z) {
  let best,
    min = Infinity
  for (const [id, p] of grid) {
    const dist = Math.hypot(p.x - x, p.z - z)
    if (dist < min) {
      min = dist
      best = id
    }
  }
  return { id: best, distance: min }
}
export function translate(holes, pin, target) {
  const origin = grid.get(holes[pin]),
    goal = grid.get(target)
  const result = holes.map((h) => {
    const p = grid.get(h)
    const near = nearest(p.x + goal.x - origin.x, p.z + goal.z - origin.z)
    return near.distance < 0.05 ? near.id : null
  })
  return result.includes(null) ? null : result
}
export function part(ref, type, value, holes, names, nets, extra = {}) {
  return {
    ref,
    type,
    value,
    holes: holes.split(' '),
    names: names.split(' '),
    nets: nets.split(' '),
    installed: true,
    ...extra,
  }
}
export const header = [
  ['D1', 'D0', 'RST', 'GND', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D11', 'D12'],
  ['VIN', 'GND', 'RST', '+5V', 'A7', 'A6', 'A5', 'A4', 'A3', 'A2', 'A1', 'A0', 'AREF', '+3V3', 'D13'],
]
export const mcu = [
  'PA9 PA10 NRST – PA12 PB0 PB7 PB6 PB1 NC NC PA8 PA11 PB5 PB4'.split(' '),
  'VIN – NRST USB PA2 PA7 PA6 PA5 PA4 PA3 PA1 PA0 VDDA LD39050 PB3'.split(' '),
]
export function nucleo(rx) {
  const holes = [],
    names = [],
    nets = []
  header.forEach((row, r) =>
    row.forEach((label, i) => {
      holes.push((rx ? 30 - i : i + 1) + (rx ? 'hd' : 'dh')[r])
      names.push(headerPin(label, mcu[r][i], 'CN' + (3 + r) + '-' + (i + 1)))
      nets.push((rx ? { A0: 'ADC' } : { D12: 'DATA' })[label] || { A4: 'D4', A5: 'D5' }[label] || label)
    }),
  )
  return {
    ref: 'U1',
    type: 'nucleo',
    value: 'NUCLEO-L011K4',
    holes,
    names,
    nets,
    installed: true,
    rotation: rx ? Math.PI : 0,
    tip: 'USB ucu ' + (rx ? 'sağa' : 'sola') + ' baksın. İki sıra pimi d ve h sıralarına eşit basınçla tak.',
  }
}
const bands = {
  47: 'Sarı · mor · siyah',
  470: 'Sarı · mor · kahverengi',
  1000: 'Kahverengi · siyah · kırmızı',
  4700: 'Sarı · mor · kırmızı',
  10000: 'Kahverengi · siyah · turuncu',
  22000: 'Kırmızı · kırmızı · turuncu',
  47000: 'Sarı · mor · turuncu',
  100000: 'Kahverengi · siyah · sarı',
}
export function resistor(ref, ohms, holes, nets, mount = 'standing') {
  const value = (ohms < 1000 ? ohms + ' ' : String(ohms / 1000).replace('.', ',') + ' k') + 'Ω'
  return part(ref, 'resistor', value, holes, '1 2', nets, {
    ohms,
    mount,
    color: bands[ohms] + ' · altın',
    tip: (mount === 'flat' ? 'Yatay' : 'Dik') + ' yerleştir. Yön fark etmez.',
  })
}
export function ceramic(ref, code, holes, nets) {
  return part(ref, 'ceramic', { 470: '47 pF', 102: '1 nF', 104: '100 nF' }[code], holes, '1 2', nets, {
    code,
    // 104 hardal sarısı MLCC; 470 (47 pF) sarı ve 102 kiremit rengi disk.
    style: code === '104' ? 'mlcc' : 'disc',
    tip: 'Üzerinde “' + code + '” yazan seramik kondansatörü tak. Kutupsuzdur.',
  })
}
export function electrolytic(ref, uF, holes, nets) {
  return part(ref, 'electrolytic', uF + ' µF / 16 V', holes, '+ −', nets, {
    uF,
    mount: 'standing',
    tip: 'Gövde şeridinin yanındaki kısa bacak eksi (−). Uzun bacak artı (+).',
  })
}
// Lean is the side of the span on which the slack lies. Lift is in mm above the collar.
export function wire(num, color, holes, net, lean, lift) {
  return part('W' + num, 'wire', jumperName(color), holes, '1 2', net + ' ' + net, {
    color,
    kind: 'dupont',
    lean,
    lift,
    tip: 'İki erkek pimi de deliklere dik tak. Kabloyu germeden yana doğru kıvır.',
  })
}
