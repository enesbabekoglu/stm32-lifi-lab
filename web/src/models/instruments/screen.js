import { canvas, face, label, mat, patch } from './parts.js'

const colors = ['#ffe436', '#36e6ff']
const white = '#e2edf4',
  dark = '#060b13'
function unit(value, u) {
  if (!Number.isFinite(value)) return '—'
  const k = value === 0 ? 0 : Math.min(3, Math.max(-4, Math.floor(Math.log10(Math.abs(value)) / 3)))
  return Number((value / 1000 ** k).toPrecision(4)) + ['p', 'n', 'µ', 'm', '', 'k', 'M', 'G'][4 + k] + u
}

// Bucket by sample time, keeping both extrema even at single-sample transitions.
// The path also connects sparse samples when the record is expanded horizontally.
function waveform(g, ch, start, span, base, scale) {
  const { data, dt, color } = ch
  if (!data?.length || !(dt > 0)) return
  const path = new Path2D(),
    n = data.length
  const step = (1540 * dt) / span,
    x0 = 30 - (start * 1540) / span
  const end = Math.min(n, Math.ceil((start + span) / dt) + 1)
  let x = -Infinity,
    low,
    high,
    prev
  function flush() {
    if (x === -Infinity) return
    const y = base - low * scale,
      z = base - high * scale
    path.lineTo(x, y)
    if (low !== high) {
      path.lineTo(x, z)
      path.lineTo(x, base - prev * scale)
    }
  }
  for (let i = Math.max(0, Math.floor(start / dt)); i < end; i++) {
    const col = Math.floor(x0 + i * step) + 0.5,
      v = data[i]
    if (!Number.isFinite(v)) continue
    if (col !== x) {
      flush()
      x = col
      low = high = v
    } else {
      low = Math.min(low, v)
      high = Math.max(high, v)
    }
    prev = v
  }
  flush()
  g.save()
  g.beginPath()
  g.rect(30, 66, 1540, 800)
  g.clip()
  g.lineJoin = 'round'
  g.strokeStyle = color
  for (const [width, alpha] of [
    [13, 0.045],
    [6, 0.12],
    [2.8, 1],
  ]) {
    g.lineWidth = width
    g.globalAlpha = alpha
    g.stroke(path)
  }
  g.restore()
}

function stats({ data, dt }) {
  if (!data?.length) return {}
  let lo = Infinity,
    hi = -Infinity,
    total = 0,
    first,
    last,
    count = 0,
    on = 0
  for (const v of data) {
    lo = Math.min(lo, v)
    hi = Math.max(hi, v)
    total += v
  }
  const mid = (lo + hi) / 2
  for (let i = 0; i < data.length; i++) {
    if (data[i] > mid) on++
    if (i && data[i - 1] <= mid && data[i] > mid) {
      first ??= i
      last = i
      count++
    }
  }
  const period = count > 1 ? ((last - first) * dt) / (count - 1) : NaN
  return {
    vpp: unit(hi - lo, 'V'),
    mean: unit(total / data.length, 'V'),
    freq: unit(1 / period, 'Hz'),
    period: unit(period, 's'),
    duty: hi > lo ? ((100 * on) / data.length).toFixed(1) + '%' : '—',
  }
}

export function screen(p, c, x, y, z) {
  const { g, map } = canvas(1600, 960, 1920)
  face(
    p,
    mat(0x030406, 0.42, 0, { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 1.24 }),
    x,
    y,
    z,
    152,
    91.2,
    'TFT',
  )
  face(p, c.lens, x, y, z + 0.48, 152, 91.2, 'Cam')
  function marker(x, y, right, color, text) {
    g.save()
    g.translate(x, y)
    g.scale(right ? 1 : -1, 1)
    g.fillStyle = color
    g.fill(new Path2D('M0 -16 H24 L40 0 L24 16 H0Z'))
    g.scale(right ? 1 : -1, 1)
    label(g, text, right ? 13 : -13, 0, 24, dark)
    g.restore()
  }
  return function setScreen({
    run = true,
    timePerDiv = 50e-6,
    sampleRate = 1e6,
    trigger = {},
    channels = [],
    measurements = [],
  } = {}) {
    const span = timePerDiv * 10,
      src = trigger.source ?? 'CH1'
    const index = Number(String(src).slice(-1)) - 1
    const list = [0, 1].map((i) => ({
      dt: 1 / sampleRate,
      on: !!channels[i],
      voltsPerDiv: 1,
      offset: 0,
      coupling: 'DC',
      probe: 10,
      ...channels[i],
      color:
        typeof channels[i]?.color === 'number'
          ? '#' + channels[i].color.toString(16).padStart(6, '0')
          : channels[i]?.color || colors[i],
    }))
    const ref = list[index] || list[0],
      level = trigger.level ?? 0
    const center = trigger.time ?? ((ref.data?.length || 0) * ref.dt) / 2
    const start = center - span / 2
    const base = (ch) => 466 - (100 * ch.offset) / ch.voltsPerDiv
    g.fillStyle = '#020508'
    g.fillRect(0, 0, 1600, 960)
    patch(g, 0, 0, 1600, 57, 0, '#121d26')
    patch(g, 10, 6, 150, 44, 4, run ? '#52e077' : '#ff5446')
    label(g, run ? (trigger.source ? "Trig'd" : 'Run') : 'Stop', 85, 29, 33, dark)
    const top = (s, x, w, color = white) => label(g, s, x, 30, 31, color, w)
    top('H', 200, 40, colors[1])
    top(unit(timePerDiv, 's') + '/div', 331, 193)
    top(unit(sampleRate, 'Sa/s'), 567, 223)
    top(unit(ref.data?.length || 0, 'pts'), 805, 185)
    top('T  ' + unit(center, 's'), 1030, 208, colors[1])
    top((typeof src === 'number' ? 'CH' + src : src) + '   ↗   ' + unit(level, 'V'), 1370, 379, ref.color)
    g.fillStyle = '#849397'
    for (let i = 0; i <= 50; i++) {
      for (let j = 0; j <= 40; j++) {
        if (i % 5 && j % 5) continue
        const x = 30 + 30.8 * i,
          y = 66 + 20 * j
        const w = i === 25 ? 14 : 3,
          h = j === 20 ? 13 : 3
        g.fillRect(x - w / 2, y - h / 2, w, h)
      }
    }
    g.setLineDash([1.8, 6.2])
    for (let i = 1; i < 10; i++) patch(g, 30 + i * 154, 66, 0, 800, 0, null, '#6b777e', 1.5)
    for (let j = 1; j < 8; j++) patch(g, 30, 66 + j * 100, 1540, 0, 0, null, '#6b777e', 1.5)
    g.setLineDash([])
    patch(g, 30, 66, 1540, 800, 0, null, '#83939a', 2)
    g.fillStyle = '#94a1a6'
    g.fillRect(799, 66, 2, 800)
    g.fillRect(30, 465, 1540, 2)
    g.fillStyle = '#ffa531'
    g.fill(new Path2D('M781 61 h38 l-19 24Z'))
    list.forEach((ch, i) => {
      if (!ch.on) return
      waveform(g, ch, start, span, base(ch), 100 / ch.voltsPerDiv)
      marker(2, Math.max(84, Math.min(850, base(ch))), true, ch.color, i + 1)
    })
    if (ref.on)
      marker(
        1598,
        Math.max(84, Math.min(850, base(ref) - (level * 100) / ref.voltsPerDiv)),
        false,
        '#ffa531',
        'T',
      )
    if (measurements?.length) {
      const names = measurements.slice(0, 6),
        w = 1480 / names.length,
        cache = list.map(stats)
      patch(g, 31, 724, 1538, 141, 0, 'rgba(5,11,17,.89)')
      names.forEach((m, i) => {
        const x = 104 + w * (i + 0.5),
          name = typeof m === 'string' ? m : (m.label ?? m.name ?? m.type ?? '—')
        const key = { vavg: 'mean', frequency: 'freq' }[name.toLowerCase()] || name.toLowerCase()
        label(g, name, x, 748, 30, white, w - 10)
        list.forEach((ch, j) => {
          if (!ch.on) return
          const val = m.values?.[j] ?? (m.channel === j + 1 ? m.value : null) ?? cache[j][key] ?? '—'
          label(g, val, x, 793 + j * 44, 32, ch.color, w - 10)
        })
      })
      list.forEach((ch, i) => {
        if (ch.on) label(g, i + 1, 65, 793 + i * 44, 32, ch.color)
      })
    }
    list.forEach((ch, i) => {
      const x = 12 + 592 * i
      patch(g, x, 881, 581, 66, 3, ch.on ? ch.color : '#485662')
      label(
        g,
        'CH' +
          (i + 1) +
          '    ' +
          (ch.on ? ch.coupling + '    ' + ch.probe + 'X      ' + unit(ch.voltsPerDiv, 'V') : 'OFF'),
        x + 290,
        916,
        40,
        dark,
        550,
      )
    })
    label(g, run ? '●   SAMPLE' : 'Ⅱ   HOLD', 1399, 916, 34, run ? '#5bdd90' : '#ff6847')
    map.needsUpdate = true
  }
}
