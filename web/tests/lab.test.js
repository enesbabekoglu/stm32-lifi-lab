import test from 'node:test'
import assert from 'node:assert/strict'
import { layout, analyze } from '../src/circuit/netlist.js'
import { encode, sampleRate } from '../src/sim/protocol.js'
import { channel, START } from '../src/sim/channel.js'
import { midpoint, scopeRecord } from '../src/sim/instruments.js'
import { greeting, uploadFrame } from '../src/scene/upload.js'
import { typingAt } from '../src/models/laptop/index.js'
import { benchLayout } from '../src/scene/benchLayout.js'

test('All probes use free holes on the expected receiver nets', () => {
  const { rx } = analyze(layout())
  const { testPins, meterVmid } = benchLayout
  for (const [point, net] of [
    [testPins.ch1, 'TIA_OUT'],
    [testPins.ch2, 'HPF'],
    [testPins.ground, 'GND'],
    [meterVmid.red, 'Vmid'],
    [meterVmid.black, 'GND'],
  ]) {
    assert.equal(point.side, 'rx')
    assert.equal(rx.used.has(point.hole), false)
    assert.equal(rx.link(point.hole), net)
  }
  assert.equal(testPins.ground.hole, meterVmid.black.hole)
})

test('Meter follows the divider, sense jumper, ground and independent receiver supply', () => {
  assert.equal(midpoint(analyze(layout()), false), 0)
  for (const ref of ['U1', 'R_D1', 'R_D2', 'W6', 'W9', 'W10', 'W11', 'W12', 'W5', 'R_F', 'U2']) {
    const boards = layout()
    boards.rx.find((p) => p.ref === ref).installed = false
    assert.equal(midpoint(analyze(boards), true), ['R_F', 'U2'].includes(ref) ? 1.65 : 0, ref)
  }
  const boards = layout()
  boards.tx[0].installed = false
  assert.equal(midpoint(analyze(boards), true), 1.65)
  boards.rx.find((p) => p.ref === 'W6').holes[1] = '13e'
  assert.equal(midpoint(analyze(boards), true), 0)
})

test('The physical scope displays the same samples as the panel and keeps both traces above measurements', () => {
  const packet = encode(greeting)
  const { state } = analyze(layout())
  for (const distance of [15, 50])
    for (const ambient of [0, 400, 600, 12000])
      for (const shield of [false, true]) {
        const trace = channel(packet, state, { distance, ambient, shield })
        const record = scopeRecord(trace)
        assert.equal(record.sampleRate, sampleRate)
        assert.deepEqual(record.measurements, ['Vpp', 'Vavg', 'Freq'])
        const n = Math.round(record.timePerDiv * 10 * sampleRate)
        for (const [i, key] of ['tia', 'hpf'].entries()) {
          const { data, offset, voltsPerDiv } = record.channels[i]
          assert.equal(data.buffer, trace[key].buffer)
          assert.deepEqual(data, trace[key].slice(START, START + n + 1))
          for (const sample of data) {
            const height = (sample + offset) / voltsPerDiv
            assert.ok(height > -2.55 && height < 4)
          }
        }
      }
})

test('Guide steps reconstruct USB, file transfer, reboot and first frame in either navigation direction', () => {
  for (const side of ['tx', 'rx']) {
    const frame = (step, ms) => uploadFrame('upload-' + step, side, ms, { typingAt }, true)
    assert.ok(frame('connect', 0).gap > 0)
    assert.equal(frame('connect', 1500).gap, 0)
    assert.equal(frame('connect', 2500).screen.usb, 'connect')
    assert.equal(frame(side, 2300).screen.file, side + '.bin')
    assert.ok(frame(side, 2300).screen.drag > 0)
    assert.ok(frame(side, 4100).screen.copy > 0)
    assert.notEqual(frame(side, 4100).blink, frame(side, 4350).blink)
    assert.equal(frame(side, 6400).screen.usb, 'disconnect')
    assert.equal(frame(side, 7200).screen.usb, 'reconnect')
    assert.equal(frame('terminal', 1000).screen.device, true)
    assert.equal(frame('terminal', 2400).screen.terminal.showBanner, false)
    assert.equal(frame('boot', 1450).screen.terminal.showBanner, true)
    assert.match(frame('test', 3500).screen.terminal.lines.join(' '), /Merhaba Li-Fi/)
    assert.equal(frame(side, 0).screen.copy, undefined)
  }
})
