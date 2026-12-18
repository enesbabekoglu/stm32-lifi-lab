import { crc16, chipSamples as C } from './protocol.js'

// Port of firmware/common/manchester_rx.c. Integer divisions truncate as in C.
// Keep the decision threshold and actual mid-bit events for the scope.
export function decode(samples) {
  const threshold = new Float32Array(samples.length),
    bits = new Float32Array(samples.length).fill(NaN),
    frames = [],
    events = []
  const decay = 4 * C
  let hi = 0,
    lo = 4095 * 4,
    level = 0,
    run = 0,
    boundary = 0,
    shift = 0,
    count = 0,
    locked = false,
    bytes = [],
    bit = NaN
  function unlock() {
    boundary = shift = 0
    locked = false
    bit = NaN
  }
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i] * 4
    hi = x >= hi ? x : hi - Math.ceil((hi - x) / decay)
    lo = x <= lo ? x : lo + Math.ceil((x - lo) / decay)
    const span = hi - lo,
      mid = (hi + lo) >> 1
    threshold[i] = mid / 4
    bits[i] = bit
    run = Math.min(3 * C, run + 1)
    if (span < 100 || run === 3 * C) {
      unlock()
      if (span < 100) continue
    }
    const h = Math.max(48, span >> 3)
    if (level ? x > mid - h : x < mid + h) continue
    level ^= 1
    const length = run
    run = 0
    if (length >= Math.ceil(0.6 * C) && length <= Math.floor(1.4 * C)) {
      boundary ^= 1
      if (boundary) continue
    } else if (length >= Math.ceil(1.2 * C) && length <= Math.floor(2.8 * C)) boundary = 0
    else {
      unlock()
      continue
    }
    bits[i] = bit = level
    shift = ((shift << 1) | level) & 0xffff
    // Preserve the actual decisions for the DMA block view, including lost sync.
    const event = { sample: i, action: 'bit', bit, locked, shift, count: locked ? count + 1 : 0 }
    events.push(event)
    if (!locked) {
      if (shift === 0x2dd4) {
        event.action = 'sync'
        event.locked = locked = true
        bytes = []
        count = 0
      }
      continue
    }
    if (++count !== 8) continue
    count = 0
    event.byte = shift & 255
    bytes.push(event.byte)
    event.action = bytes.length === 1 ? 'length' : bytes.length <= bytes[0] + 1 ? 'data'
      : bytes.length === bytes[0] + 2 ? 'high' : 'crc'
    event.pos = bytes.length - 2
    if (!bytes[0] || bytes[0] > 64) {
      unlock()
      continue
    }
    if (bytes.length === bytes[0] + 3) {
      const expected = crc16(bytes.slice(0, -2)),
        received = bytes.at(-2) * 256 + bytes.at(-1)
      const payload = Uint8Array.from(bytes.slice(1, -2))
      frames.push({
        ok: expected === received,
        payload,
        text: new TextDecoder().decode(payload),
        expected,
        received,
        end: i,
      })
      unlock()
    }
  }
  return { frames, threshold, bits, events }
}
