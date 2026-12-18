import * as T from 'three'
import { createLaptop } from '../models/laptop/index.js'
import { createMultimeter, createOscilloscope } from '../models/instruments/index.js'
import { sides, holeName } from '../ui/names.js'
import { scopeRecord } from '../sim/instruments.js'
import { benchLayout } from './benchLayout.js'
import { usb } from './bench.js'
import { createLeads } from './leads.js'
import { serialPorts, uploadFrame } from './upload.js'

const ends = ['tx', 'rx']
const { laptops, testPins, meterVmid } = benchLayout
const ground = holeName(testPins.ground.hole)
const signals = [
  'Kanal 1 → ' + testPins.ch1.hole + ', transimpedans yükselteci çıkışı',
  'Kanal 2 → ' + testPins.ch2.hole + ', yüksek geçiren filtre çıkışı',
]
const probes = {
  red: 'Kırmızı prob → ' + meterVmid.red.hole + ', orta nokta gerilimi',
  black: 'Siyah prob → ' + holeName(meterVmid.black.hole),
}
export const testHoles = new Set([...Object.values(testPins), ...Object.values(meterVmid)].map((p) => p.hole))

function place(device, layout) {
  device.group.position.fromArray(layout.position)
  device.group.rotation.y = T.MathUtils.degToRad(layout.yawDeg)
}
function equipment(side, title, description, specs, ...children) {
  const group = new T.Group()
  group.add(...children)
  group.userData = { side, p: { side, type: 'equipment', title, description, specs, installed: true } }
  return group
}

export function createLab(scene, bases, boardNode, invalidate, shadows) {
  const computers = {},
    cables = {},
    roots = [],
    live = {},
    connected = { tx: true, rx: true }
  for (const side of ends) {
    const layout = laptops[side]
    const laptop = (computers[side] = createLaptop({ side, seed: side === 'tx' ? 21 : 86 }))
    place(laptop, layout)
    laptop.setLid(layout.lidDeg)
    laptop.update()
    const cable = (cables[side] = usb(laptop.ports[layout.port], side))
    cable.group.userData.info = sides[side] + ' USB veri kablosu · USB-A → mikro USB (CN1)'
    const root = equipment(
      side,
      sides[side] + ' dizüstü bilgisayarı',
      'NUCLEO-L011K4 geliştirme kartına güç verir. Aynı kablo üzerinden yazılım yüklenir ve ' +
        (side === 'tx'
          ? 'seri terminale yazılan metin vericiye gönderilir.'
          : 'alıcının doğruladığı metin ve istatistikler okunur.'),
      [
        side === 'tx' ? 'Sağ USB-A girişi → mikro USB (CN1)' : 'Sol arka USB-A girişi → mikro USB (CN1)',
        serialPorts[side] + ' · 115200 baud',
        '8 veri biti, eşlik yok, 1 dur biti',
      ],
      laptop.group,
      cable.group,
    )
    root.userData.p.computer = true
    root.userData.p.view = side === 'tx' ? 9 : 10
    roots.push(root)
  }
  const scope = createOscilloscope(),
    meter = createMultimeter()
  place(scope, benchLayout.scope)
  place(meter, benchLayout.meter)
  meter.group.rotateX(-Math.PI / 2)
  meter.group.position.y += 13.43
  meter.setDial('DCV20')
  const { pins, jumpers, place: placeLeads, wires } = createLeads(scope, meter)
  const instruments = new T.Group()
  const osc = equipment(
    'rx',
    'İki kanallı sayısal osiloskop',
    'Alıcıdaki işareti yüksek geçiren filtreden önce ve sonra gösterir. İki probun toprak klipsi ortak erkek-erkek Dupont jumper kabloya bağlıdır.',
    [...signals, 'Toprak → ' + ground, 'Tepeden tepeye gerilim, ortalama gerilim ve frekans'],
    scope.group,
    scope.probes,
    pins,
  )
  const multimeter = equipment(
    'rx',
    'Sayısal multimetre',
    'Alıcıdaki iki 10 kΩ direncin oluşturduğu gerilim bölücünün orta noktasını ön toprak rayına göre ölçer.',
    [...Object.values(probes), 'Doğru gerilim · 20 V kademesi'],
    meter.group,
    meter.probes,
  )
  osc.userData.p.view = 11
  multimeter.userData.p.view = 12
  instruments.add(osc, multimeter)
  scene.add(...roots, instruments)
  roots.push(osc, multimeter)
  for (const ch of [1, 2]) {
    const key = 'ch' + ch
    const label = 'Osiloskop · ' + signals[ch - 1]
    for (const obj of [scope.handles[ch], wires[key].lead, scope.group.getObjectByName('BNC ' + ch)])
      obj.userData.info = label
    jumpers[key].userData.info = label + ' · Erkek-erkek Dupont jumper kablo'
    for (const obj of [scope.clips[ch], wires['earth' + ch].lead])
      obj.userData.info = 'Osiloskop · Kanal ' + ch + ' toprak klipsi → ' + ground
  }
  jumpers.ground.userData.info = 'Ortak toprak · Erkek-erkek Dupont jumper kablo → ' + ground
  for (const color of ['red', 'black']) {
    for (const obj of [meter.group.getObjectByName(color + ' · 4 mm'), meter.handles[color], wires[color].lead])
      obj.userData.info = 'Multimetre · ' + probes[color]
  }

  let guide, start, frame, demo, key, releaseAt, sample, reading, lastRecord
  const gap = { tx: 0, rx: 0 },
    indicators = {}
  let ledVersion = 0,
    lastSpacing
  function power(side, separation, blink) {
    const node = boardNode(side, 'U1')
    cables[side].group.visible = node.visible && node.userData.p.installed && guide !== 'assembly'
    if (cables[side].group.visible) cables[side].route(node.children[0], separation)
    const on = separation === 0 && node.userData.p.installed
    const leds = node.children[0].userData.leds
    const old = indicators[side]
    if (old?.leds === leds && old.on === on && old.blink === blink && separation === gap[side]) return
    indicators[side] = { leds, on, blink }
    ledVersion++
    leds.LD2.setOn(on)
    leds.LD1.setOn(on ? (blink == null ? 0.38 : 1) : 0, blink == null ? undefined : blink ? 0x27ff55 : 0xff2211)
    if (!on) leds.LD3.setOn(false)
    if (gap[side] !== separation) shadows()
    gap[side] = separation
    invalidate()
  }
  function display(side, state) {
    if (computers[side].screen.setState(state)) invalidate()
  }
  function mirror(side) {
    display(side, connected[side] ? { terminal: live[side] } : { usb: 'disconnect' })
  }
  function press(next) {
    if (next === key) return
    key = next
    computers.tx.setPressedKeys(key ? [key] : [])
    invalidate()
  }
  function measure({ trace, voltage }) {
    if (reading !== voltage) {
      reading = voltage
      meter.setReading({ text: voltage.toFixed(2) })
      invalidate()
    }
    const record = scopeRecord(trace)
    if (
      lastRecord &&
      record.channels.every(({ data }, i) => data.every((v, j) => v === lastRecord.channels[i].data[j]))
    )
      return
    lastRecord = record
    scope.setScreen(record)
    invalidate()
  }
  function tick(now) {
    if (!guide) {
      if (key && now >= releaseAt) press()
      return
    }
    if (guide === 'assembly' || frame === 150) return
    const elapsed = Math.max(0, now - start)
    const n = Math.min(150, Math.floor(elapsed / 50))
    if (frame === n) return
    const previous = frame
    frame = n
    for (const side of ends) {
      const state = uploadFrame(guide, side, n * 50, computers[side], demo.trace.frames[0]?.ok)
      display(side, state.screen)
      if (side === 'tx') press(state.key)
      power(side, state.gap ?? 0, state.blink)
    }
    if (guide === 'upload-connect' && gap.rx === 0 && !reading) measure(demo.idle)
    if (guide === 'upload-test' && previous < 60 && n >= 60) measure(demo)
  }
  return {
    roots,
    tick,
    computers,
    scope,
    meter,
    get ledVersion() {
      return ledVersion
    },
    space() {
      for (const side of ends) this.board(side)
      if (lastSpacing === bases.rx.position.x) return
      lastSpacing = bases.rx.position.x
      // Preserve the shared 15 cm pose. Slide the meter towards the operator
      // as the transmitter and its USB plug move into its footprint.
      meter.group.position.z =
        benchLayout.meter.position[2] + 50 * T.MathUtils.smoothstep(-bases.tx.position.x, 122, 167)
      placeLeads(bases)
    },
    board(side) {
      power(side, gap[side])
    },
    show(on) {
      instruments.visible = on
      if (on && !guide && sample) measure(sample)
      shadows()
    },
    connect(side, on) {
      connected[side] = on
      if (guide) return
      power(side, on ? 0 : 13)
      mirror(side)
    },
    serial(side, lines, input) {
      live[side] = { lines, input, showBanner: false, port: serialPorts[side] }
      if (!guide) mirror(side)
    },
    keyDown(name) {
      if (guide) return
      releaseAt = performance.now() + 125
      press(name)
    },
    sample(trace, voltage) {
      sample = { trace, voltage }
      if (!guide && instruments.visible) measure(sample)
    },
    step(id, data, off) {
      guide = id
      demo = data
      start = performance.now()
      frame = -1
      press()
      pins.visible = scope.probes.visible = meter.probes.visible = id !== 'assembly'
      if (!id) {
        for (const side of ends) this.connect(side, connected[side])
        measure(sample)
      } else if (id === 'assembly') {
        for (const side of ends) {
          power(side, 13)
          display(side, {})
        }
        measure(off)
      } else {
        measure(id === 'upload-connect' ? off : ['upload-help', 'upload-tools'].includes(id) ? demo : demo.idle)
        tick(start)
      }
      shadows()
    },
  }
}
