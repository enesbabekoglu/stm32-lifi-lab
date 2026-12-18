import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { crc16, encode } from '../src/sim/protocol.js'
import { channel, shieldTransmission } from '../src/sim/channel.js'
import { decode } from '../src/sim/decoder.js'
import { layout, analyze } from '../src/circuit/netlist.js'

const message = 'STM32 Li-Fi test 0123456789',
  packet = encode(message)
test('CCITT-FALSE, MSB first IEEE 802.3', () => {
  assert.equal(crc16(new TextEncoder().encode('123456789')), 0x29b1)
  assert.deepEqual([...packet.chips.slice(0, 8)], [0, 1, 1, 0, 0, 1, 1, 0])
})
for (const distance of [15, 30, 50])
  test('round trip at ' + distance + ' cm', () => {
    const state = analyze(layout()).state
    for (const text of [message, 'A', 'Bursa Teknik Üniversitesi', '0'.repeat(64)]) {
      const data = channel(encode(text), state, { distance })
      assert.equal(data.frames.length, 1)
      assert.equal(data.frames[0].ok, true)
      assert.equal(data.frames[0].text, text)
      assert.ok(data.tia[155] - data.hpf[155] > 0)
    }
  })
test('optical and analog failures stop reception', () => {
  for (const [side, ref, reverse] of [
    ['tx', 'D1', true],
    ['rx', 'D1', true],
    ['rx', 'R_F'],
    ['rx', 'W8'],
    ['tx', 'W4'],
  ]) {
    const b = layout(),
      p = b[side].find((p) => p.ref === ref)
    if (reverse) p.holes.reverse()
    else p.installed = false
    const data = channel(packet, analyze(b).state)
    assert.equal(data.frames.length, 0)
    if (ref === 'R_F' || (side === 'rx' && reverse)) assert.ok(data.saturated)
    if (side === 'tx') {
      assert.equal(data.iPeak, 0)
      assert.ok(data.led.every((x) => !x))
    }
  }
})
for (const name of fs.readdirSync('public/testvectors').filter((n) => n.endsWith('.json'))) {
  test('firmware ' + name, () => {
    const vector = JSON.parse(fs.readFileSync('public/testvectors/' + name))
    const { frames } = decode(vector.samples)
    assert.equal(frames[0].ok, true)
    assert.equal(frames[0].text, vector.expectedText)
  })
}
test('inverse square, half-intensity angle, overload and CRC rejection', () => {
  const state = analyze(layout()).state
  const near = channel(packet, state)
  assert.ok(Math.abs(near.signal * 1e6 - 11.56) < 0.01)
  assert.equal(near.signal / channel(packet, state, { distance: 30 }).signal, 4)
  assert.equal(near.signal / channel(packet, state, { angle: 17 }).signal, 2)
  const saturated = channel(packet, state, { ambient: 1500, shield: false })
  assert.ok(saturated.tia[1000] > 3.27)
  assert.equal(saturated.frames.length, 0)
  const damaged = encode(message)
  for (const i of [112, 113]) damaged.chips[i] ^= 1
  assert.equal(channel(damaged, state).frames[0].ok, false)
})

test('BPW34 illuminance, black tube and output limits', () => {
  const state = analyze(layout()).state
  const dark = channel(packet, state, { ambient: 0 })
  assert.ok(Math.abs(dark.dc - 1.65) < 0.00001)
  assert.equal(dark.ripple, 0)
  const room = channel(packet, state, { ambient: 400, shield: false })
  assert.ok(Math.abs(room.ambientCurrent - 28) < 0.001)
  assert.ok(Math.abs(room.dc - (1.65 + 28e-6 * 22000)) < 0.0001)
  assert.equal(room.clipped, false)
  const window = channel(packet, state, { ambient: 1000, shield: false })
  assert.ok(window.clipped && !window.saturated)
  assert.ok(shieldTransmission > 0.013 && shieldTransmission < 0.014)
  for (const ambient of [1500, 10000]) {
    const bare = channel(packet, state, { ambient, shield: false })
    const tube = channel(packet, state, { ambient, shield: true })
    assert.ok(bare.saturated && !tube.clipped)
    assert.ok(Math.abs(bare.dc - 3.28) < 0.00001)
    assert.equal(bare.frames.length, 0)
    assert.ok(Math.abs(tube.ambientCurrent / bare.ambientCurrent - shieldTransmission) < 1e-6)
    assert.equal(tube.signal, bare.signal)
    assert.ok(tube.frames[0].ok)
  }
})

test('100 Hz is attenuated by the 339 Hz high-pass, not removed', () => {
  const idle = { ...analyze(layout()).state, led: false }
  const trace = channel(packet, idle, { ambient: 400, shield: false })
  const span = (x) => Math.max(...x) - Math.min(...x)
  assert.ok(Math.abs(span(trace.tia) - 2 * 0.6 * 28e-6 * 22000) < 0.001)
  assert.ok(Math.abs(span(trace.hpf) / span(trace.tia) - 0.28) < 0.005)
  // One 10 ms cycle later the sinusoid repeats, but shot noise remains.
  const diff = trace.tia.slice(1600).map((value, i) => value - trace.tia[i])
  const rms = Math.sqrt(diff.reduce((sum, x) => sum + x * x, 0) / diff.length)
  assert.ok(rms > 0.00002 && rms < 0.00004)
})

test('flicker corrupts real decoded bytes at long range, the tube restores reception', () => {
  const state = analyze(layout()).state
  let bad = 0
  for (let seed = 1; seed <= 24; seed++) {
    const opts = { seed, ambient: 600, shield: false }
    assert.ok(channel(packet, state, opts).frames[0].ok)
    const far = channel(packet, state, { ...opts, distance: 50 })
    if (far.frames[0] && !far.frames[0].ok) {
      assert.notEqual(far.frames[0].expected, far.frames[0].received)
      bad++
    }
    assert.ok(channel(packet, state, { ...opts, distance: 50, shield: true }).frames[0].ok)
  }
  assert.ok(bad > 0 && bad < 24)
})

test('shield changes during reception leave earlier samples intact', () => {
  const state = analyze(layout()).state
  const history = channel(packet, state, { ambient: 1500, shield: false })
  const resumeAt = 1600
  const restored = channel(packet, state, { ambient: 1500, shield: true, resumeAt, history })
  assert.deepEqual(restored.samples.slice(0, resumeAt), history.samples.slice(0, resumeAt))
  assert.equal(restored.frames.length, 0)
  assert.equal(channel(packet, state, { ambient: 1500, shield: true }).frames[0].ok, true)
})
