import { test } from 'node:test'
import assert from 'node:assert/strict'
import { layout, analyze } from '../src/circuit/netlist.js'
import { grid } from '../src/circuit/components.js'

test('400 holes, 42 unique parts, all expected connections', () => {
  const b = layout(),
    n = analyze(b)
  assert.equal(grid.size, 400)
  assert.equal(b.tx.length + b.rx.length, 42)
  assert.deepEqual(n.issues, [])
  for (const key of ['pb4', 'led', 'power', 'diode', 'feedback', 'hpf', 'adc']) assert.ok(n.state[key], key)
})
test('gain stage: two 100 kΩ in parallel give ×6', () => {
  const gain = (...missing) => {
    const b = layout()
    for (const ref of missing) b.rx.find((p) => p.ref === ref).installed = false
    return analyze(b).state.gain
  }
  assert.equal(gain(), 6)
  assert.equal(gain('R3'), 11)
  assert.equal(gain('R2', 'R3'), 0)
  assert.equal(gain('R1'), 1)
})
for (const [side, ref, flag] of [
  ['tx', 'W4', 'led'],
  ['tx', 'W1', 'led'],
  ['rx', 'R_F', 'feedback'],
  ['rx', 'W8', 'adc'],
  ['rx', 'W11', 'power'],
  ['rx', 'W7', 'hpf'],
]) {
  test('disconnect ' + side + ' ' + ref, () => {
    const b = layout()
    b[side].find((p) => p.ref === ref).installed = false
    const n = analyze(b)
    assert.ok(n.issues.length)
    assert.equal(n.state[flag], false)
  })
}
test('polarity, shorts, equivalent holes', () => {
  const b = layout()
  b.tx.find((p) => p.ref === 'W4').holes[1] = '25b'
  assert.deepEqual(analyze(b).issues, [])
  for (const side of ['rx', 'tx']) b[side].find((p) => p.ref === 'D1').holes.reverse()
  assert.equal(analyze(b).state.reversed, true)
  assert.equal(analyze(b).state.led, false)
  b.rx.find((p) => p.ref === 'W11').holes[1] = 'B-GND@10.5'
  assert.ok(analyze(b).rx.short)
})
test('a wire to a floating strip adds a connection and breaks the original one', () => {
  const b = layout()
  b.tx.find((p) => p.ref === 'W4').holes[1] = '24a'
  const n = analyze(b)
  for (const kind of ['Fazladan bağlantı', 'Eksik bağlantı']) assert.ok(n.issues.some((i) => i.kind === kind))
  assert.equal(n.state.led, false)
})
test('nonpolar components and wires work in either direction', () => {
  const b = layout()
  for (const p of [...b.tx, ...b.rx]) if (['resistor', 'wire', 'ceramic'].includes(p.type)) p.holes.reverse()
  assert.deepEqual(analyze(b).issues, [])
  assert.deepEqual(analyze(b).state, analyze(layout()).state)
})
