import { START } from './channel.js'
import { sampleRate } from './protocol.js'

// 11c is fed through W6. Check both rails and the sense connection,
// independently of the gain stage and the presence of the amplifier.
export function midpoint(net, powered) {
  const r = net.rx
  if (
    !powered ||
    r.short ||
    r.issues.some((i) => i.kind === 'Ters kutuplama') ||
    !['U1', 'R_D1', 'R_D2', 'W6', 'W10'].every(r.ok)
  )
    return 0
  const touches = (ref, pin) => [0, 1].some((i) => r.connected(ref, i, 'U1', pin))
  return touches('R_D1', 28) && touches('R_D2', 16) ? 1.65 : 0
}

// Trigger on the first preamble edge. Measure exactly the displayed record.
// Leave the bottom 1.5 divisions free for the instrument's measurement table.
export function scopeRecord(trace) {
  const timePerDiv = 200e-6
  const count = Math.round(timePerDiv * sampleRate * 10)
  const channels = ['tia', 'hpf'].map((key, i) => {
    const data = trace[key].subarray(START, START + count + 1)
    const low = Math.min(...data),
      high = Math.max(...data)
    const voltsPerDiv = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2].find((v) => high - low <= 2.7 * v)
    const offset = (i ? -0.95 : 2.25) * voltsPerDiv - (low + high) / 2
    return { data, voltsPerDiv, offset, coupling: 'DC', probe: 10 }
  })
  const { data } = channels[0]
  const level = (Math.min(...data) + Math.max(...data)) / 2
  return {
    timePerDiv,
    sampleRate,
    channels,
    trigger: { source: 'CH1', level, time: timePerDiv * 5 },
    measurements: ['Vpp', 'Vavg', 'Freq'],
  }
}
