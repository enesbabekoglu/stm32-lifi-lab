import { sampleRate, chipSamples } from './protocol.js'
import { decode } from './decoder.js'

const rail = 3.28
const clamp = (x) => Math.max(0.02, Math.min(rail, x))
const dt = 1 / sampleRate
const pole = (r, c) => 1 - Math.exp(-dt / (r * c))
export const START = 160
export const peakCurrent = (5 - 1.35 - 0.2) / 47

// Vishay BPW34, doc. 81521 p. 2: 50 µA at 950 nm, 1 mW/cm² = 10 W/m².
// Approximate 940 nm by that value. Illuminant A: 70 µA/klx shorted,
// 75 µA/klx at 5 V. Use 70 at our low bias; actual spectra vary widely.
const area = 7.5e-6
const responsivity = 50e-6 / (10 * area)
const flickerHz = 100
const period = sampleRate / flickerHz
// A diffuse hemisphere through the model's 25 mm × Ø5.8 mm black tube:
// integrate cos(theta) dΩ within its aperture. On-axis LED light passes.
export const shieldTransmission = Math.sin(Math.atan(2.9 / 25)) ** 2

export function channel({ chips }, state, {
  distance = 15, ambient = 400, shield = true, angle = 0, seed = 17, history, resumeAt = 0,
} = {}) {
  const frameEnd = START + chips.length * chipSamples
  const length = frameEnd + 480
  const [pb4, led, tia, hpf, out, adc] = Array.from({ length: 6 }, () => new Float32Array(length))
  const samples = new Uint16Array(length)
  const beam = Math.pow(0.5, (angle / 17) ** 2)
  const signal = ((0.052 * beam) / (distance / 100) ** 2) * area * responsivity
  const iPeak = state.pb4 && state.led ? peakCurrent : 0
  const vm = state.power ? 1.65 : 0
  const tiaAlpha = state.cf ? pole(22000, 47e-12) : 1
  const hpAlpha = 1 - pole(4700, 100e-9),
    rcAlpha = state.rc ? pole(1000, 1e-9) : 1
  let prev = vm,
    ac = 0,
    v = vm,
    rng = seed
  function rand() {
    rng = (Math.imul(1664525, rng) + 1013904223) >>> 0
    return rng / 4294967296
  }
  // A poorly smoothed full-wave LED lamp supplies up to 600 lx with
  // 60% modulation. Extra window light is steady, not mains-modulated.
  const perLux = state.diode ? 0.07 * (shield ? shieldTransmission : 1) : 0
  const ambientCurrent = ambient * perLux // µA
  const modulation = Math.min(ambient, 600) * perLux * 0.6
  // Mix consecutive packet seeds so their start phases are independent
  // of the first (highly correlated) samples of the linear generator.
  const phase = 2 * Math.PI * ((Math.imul(seed, 0x9e3779b9) >>> 0) / 4294967296)
  // A forward-biased, reversed BPW34 clamps the inverting input below Vmid.
  const forcedHigh = !state.feedback || state.reversed
  const saturated = state.power && (forcedHigh || vm + 0.022 * (ambientCurrent - modulation) >= rail)
  let clipped = false, dc = 0, low = Infinity, high = -Infinity
  // Measure the idle level over one complete mains ripple period.
  for (let i = -period; i < length; i++) {
    // Changing the bench mid-frame cannot repair or erase earlier samples.
    if (history && i >= 0 && i < resumeAt) {
      for (let k = 0; k < 6; ++k) rand()
      pb4[i] = history.pb4[i]
      led[i] = history.led[i]
      tia[i] = prev = history.tia[i]
      hpf[i] = history.hpf[i]
      ac = hpf[i] - vm
      out[i] = v = history.out[i]
      adc[i] = history.adc[i]
      samples[i] = history.samples[i]
      continue
    }
    const on = state.pb4 && chips[Math.floor((i - START) / chipSamples)] === 1
    const background = (ambientCurrent + modulation * Math.sin(2 * Math.PI * i / period + phase)) * 1e-6
    const current = background + (state.diode && on && iPeak ? signal : 0)
    // In-band shot noise: variance 2qIB, B = fs/2. Three uniforms
    // centred and scaled to unit variance approximate a normal deviate.
    const shot = Math.sqrt(1.602176634e-19 * current * sampleRate) * (2 * (rand() + rand() + rand()) - 3)
    const target = forcedHigh ? rail : clamp(vm + 22000 * (current + shot))
    if (state.power && target === rail) clipped = true
    if (i === -period) prev = target
    const b = state.power ? prev + tiaAlpha * (target - prev) : 0
    ac = state.power && state.hpf ? hpAlpha * (ac + b - prev) : 0
    prev = b
    const a = state.power ? (state.gain ? clamp(vm + ac * state.gain) : 3.28) : 0
    v += rcAlpha * ((state.adc ? a : 0) - v)
    if (i < 0) {
      dc += b / period
      low = Math.min(low, b)
      high = Math.max(high, b)
      continue
    }
    const noise = (rand() + rand() + rand() - 1.5) * (state.noisy ? 0.045 : 0.004)
    pb4[i] = on ? 3.3 : 0
    led[i] = on ? iPeak * 1000 : 0
    tia[i] = b
    hpf[i] = vm + ac
    out[i] = v
    samples[i] = Math.min(4095, Math.max(0, Math.round(((v + noise) * 4095) / 3.3)))
    adc[i] = (samples[i] * 3.3) / 4095
  }
  const result = decode(samples)
  return {
    pb4, led, tia, hpf, out, adc, samples, ...result, signal, iPeak,
    frameEnd, ambientCurrent, dc, ripple: high - low, saturated, clipped,
  }
}
