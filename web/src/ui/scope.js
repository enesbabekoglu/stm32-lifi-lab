import { channels } from './names.js'
import { $, all } from './icons.js'
import { START } from '../sim/channel.js'

const probes = {
  pb4: ['tx', '15a', 7],
  led: ['tx', '30f', 6],
  tia: ['rx', '6f', 5],
  hpf: ['rx', '7e', 4],
  out: ['rx', '4b', 3],
  adc: ['rx', '19a', 9],
  bits: ['rx', '19d', 5],
}
const colors = ['#44dfc7', '#ffbd6b', '#b89aff', '#70c3ff']
const tr = (x) => String(x).replace('.', ',')
export function oscilloscope(invalidate, hint) {
  const canvas = $('#plot canvas'),
    ctx = canvas.getContext('2d')
  const compare = $('#compare')
  const selected = ['pb4', 'tia', 'hpf', 'adc']
  const enabled = [true, true, true, true]
  const options = Object.entries(channels)
    .map(([key, name]) => '<option value="' + key + '">' + name + '</option>')
    .join('')
  const time = $('#time'),
    volts = $('#volts'),
    offset = $('#offset')
  let auto, trace,
    dirty = true,
    playHead = null,
    example = false
  $('#channels').innerHTML =
    selected
      .map(
        (channel, i) =>
          `<label style="color:${colors[i]}"><input type="checkbox" checked aria-label="${i + 1}. kanalı göster"><b>${i + 1}</b><div class="channelName"><span></span><select aria-label="${i + 1}. kanal">${options}</select></div><output></output></label>`,
      )
      .join('') + '<small id="trigger"></small>'
  $('#markers').innerHTML = colors
    .map((color, i) => '<span tabindex="0" style="color:' + color + '">' + (i + 1) + '</span>')
    .join('')
  function showName(select, i) {
    const name = channels[select.value]
    select.previousElementSibling.textContent = name
    const dot = $('#markers').children[i]
    dot.setAttribute('aria-label', (i + 1) + '. kanal · ' + name)
    dot.onpointerenter = (e) => hint(e, dot.getAttribute('aria-label'))
    dot.onpointerleave = dot.onblur = () => hint()
    dot.onfocus = () => {
      const { x, y } = dot.getBoundingClientRect()
      hint({ clientX: x, clientY: y }, dot.getAttribute('aria-label'))
    }
  }
  all('#channels input').forEach((toggle, i) => {
    toggle.onchange = () => {
      enabled[i] = toggle.checked
      dirty = true
      invalidate()
    }
  })
  all('#channels select').forEach((select, i) => {
    select.value = selected[i]
    showName(select, i)
    select.onchange = () => {
      showName(select, i)
      selected[i] = select.value
      dirty = true
      invalidate()
    }
  })
  time.innerHTML = [25, 50, 100, 200, 500, 1000, 2000, 5000]
    .map((us) => '<option value="' + us + '">' + (us >= 1000 ? us / 1000 + ' ms' : us + ' µs') + '</option>')
    .join('')
  volts.innerHTML =
    '<option value="0">Otomatik</option>' +
    [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2]
      .map((v) => '<option value="' + v + '">' + tr(v) + ' V</option>')
      .join('')
  time.value = 200
  for (const control of [time, volts, offset])
    control.oninput = () => {
      offset.style.setProperty('--fill', offset.value + '%')
      dirty = true
    }
  compare.onchange = () => {
    all('#channels label').forEach((label, i) => {
      label.hidden = compare.checked && (i === 0 || i === 3)
      const select = label.querySelector('select')
      const toggle = label.querySelector('input')
      toggle.disabled = compare.checked
      toggle.checked = compare.checked || enabled[i]
      select.value = compare.checked ? ['pb4', 'tia', 'hpf', 'adc'][i] : selected[i]
      select.disabled = compare.checked
      showName(select, i)
    })
    dirty = true
    invalidate()
  }
  new ResizeObserver(() => (dirty = true)).observe(canvas)
  function markers({ probe }) {
    const placed = []
    all('#markers span').forEach((dot, i) => {
      const [side, h, height] = probes[compare.checked ? ['pb4', 'tia', 'hpf', 'adc'][i] : selected[i]],
        p = probe(side, h, height)
      dot.hidden = (!compare.checked && !enabled[i]) || !p.visible || !canvas.clientWidth || (compare.checked && (i === 0 || i === 3))
      if (dot.hidden) return
      // Keep every label reachable even when probes share a hole or overlap at low zoom.
      let y = p.y
      while (placed.some((a) => Math.hypot(p.x - a.x, y - a.y) < 25)) y -= 26
      placed.push({ x: p.x, y })
      dot.style.left = p.x + 'px'
      dot.style.top = y + 'px'
      dot.style.setProperty('--stem', p.y - y + 14 + 'px')
    })
  }
  function draw() {
    if (!trace || !dirty || !canvas.clientWidth) return
    dirty = false
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      dpr = Math.min(devicePixelRatio, 2)
    canvas.width = w * dpr
    canvas.height = h * dpr
    ctx.scale(dpr, dpr)
    const overlap = compare.checked
    const visible = overlap ? [1, 2] : [0, 1, 2, 3].filter(i => enabled[i])
    const lane = (h - 20) / (overlap ? 1 : Math.max(1, visible.length)),
      division = w / 10,
      step = Number(time.value) * 0.16
    const last = trace.samples.length
    const first = Math.max(0, START - step)
    // Leave at most one division after the final chip at 100% position.
    const range = Math.max(0, Math.min(last, trace.frameEnd + step) - first - 10 * step)
    offset.disabled = !range
    const begin = Math.round(first + (offset.value / 100) * range)
    const end = Math.min(last, Math.ceil(begin + step * 10))
    const x = (i) => ((i - begin) * division) / step
    ctx.font = '10px "IBM Plex Mono"'
    ctx.lineWidth = 1
    ctx.fillStyle = '#8194a8'
    for (let i = 0; i <= 10; i++) {
      ctx.fillStyle = '#243441'
      ctx.fillRect(Math.round(i * division), 0, 1, h - 19)
      ctx.fillStyle = '#8194a8'
      if (division < 60 && i % 2) continue
      const us = Math.round((begin - START + i * step) * 6.25)
      ctx.fillText(
        Math.abs(us) >= 1000 ? tr((us / 1000).toFixed(2)) + ' ms' : us + ' µs',
        division * i + 3,
        h - 5,
      )
    }
    const outputs = all('#channels output')
    for (const output of outputs) output.textContent = ''
    if (!visible.length) ctx.fillText('Bir ölçüm kanalı aç.', 15, 25)
    for (const key of ['pb4', 'tia', 'hpf', 'adc', 'out']) {
      if (auto[key]) continue
      let amplitude = 0
      for (const value of trace[key]) amplitude = Math.max(amplitude, Math.abs(value - 1.65))
      auto[key] = [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2].find(v => amplitude <= v * 1.1) || 2
    }
    for (const i of visible) {
      const key = overlap ? (i === 1 ? 'tia' : 'hpf') : selected[i],
        values = trace[key]
      const top = overlap ? 0 : lane * visible.indexOf(i)
      const caption = overlap ? 36 : 17
      const graphHeight = lane - caption
      const center = top + caption + graphHeight / 2
      const dc = key === 'led' ? 37 : key === 'bits' ? 0.5 : 1.65
      const scale =
        key === 'led' ? 50 : key === 'bits' ? 1 : Number(volts.value) || (overlap ? Math.max(auto.tia, auto.hpf) : auto[key])
      const y = (v) => center - ((v - dc) * (graphHeight * 0.41)) / scale
      if (!overlap || i === 1) {
        ctx.fillStyle = '#384450'
        ctx.fillRect(0, top, w, 1)
        ctx.fillStyle = '#263441'
        ctx.fillRect(0, center, w, 1)
        if (overlap) {
          for (const j of [-1, 1]) ctx.fillRect(0, center + j * graphHeight * 0.41, w, 1)
          ctx.fillStyle = '#8194a8'
          ctx.fillText('1,65 V', w - 45, center - 4)
        }
      }
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, top + caption, w, graphHeight - 1)
      ctx.clip()
      const digital = ['pb4', 'led', 'bits', 'adc'].includes(key)
      function line(data, k, color, threshold = false) {
        ctx.beginPath()
        ctx.strokeStyle = color
        ctx.lineWidth = threshold ? 1.2 : 1.55
        let previous = NaN
        for (let j = Math.max(0, begin); j < end; j++) {
          const value = data[j] * k
          if (Number.isFinite(value)) {
            if (Number.isFinite(previous)) {
              if (digital && !threshold) ctx.lineTo(x(j), y(previous))
              ctx.lineTo(x(j), y(value))
            } else ctx.moveTo(x(j), y(value))
          }
          previous = value
        }
        ctx.stroke()
      }
      line(values, 1, colors[i])
      if (key === 'adc') {
        ctx.setLineDash([4, 3])
        line(trace.threshold, 3.3 / 4095, '#f1f7ff', true)
        if (division / step > 4) {
          ctx.fillStyle = colors[i]
          for (let j = begin; j < end; j++) ctx.fillRect(x(j) - 1.5, y(values[j]) - 1.5, 3, 3)
        }
      }
      ctx.restore()
      const units = key === 'bits' ? ' bit' : key === 'led' ? ' mA' : ' V'
      outputs[i].textContent = tr(scale) + units
      ctx.fillStyle = '#0a1017d9'
      const textTop = top + (overlap ? (i - 1) * 18 : 0)
      const level = key === 'tia'
        ? ' · Ortalama ' + tr(trace.dc.toFixed(3)) + ' V · 100 Hz ' + Math.round(trace.ripple * 1000) + ' mV' +
          (trace.saturated ? ' · Doyumda' : trace.clipped ? ' · Kırpılıyor' : '')
        : key === 'hpf' ? ' · Başlangıç ' + tr(values[START - 1].toFixed(3)) + ' V'
        : key === 'adc' ? ' · ┄ Karar eşiği' : ''
      const label = channels[key] + level
      ctx.fillRect(5, textTop + 3, ctx.measureText(label).width + 8, 15)
      ctx.fillStyle = colors[i]
      ctx.fillText(label, 9, textTop + 14, w - 18)
    }
    $('#trigger').textContent = (example ? 'Örnek' : 'Kayıt') + ' · Tetik 0 µs · 160 bin örnek/s'
    ctx.fillStyle = '#e5eefa88'
    ctx.fillRect(x(START), 0, 1, h - 20)
    if (playHead !== null) {
      ctx.fillStyle = '#fff'
      ctx.fillRect(x(playHead), 0, 2, h - 20)
    }
  }
  function reset() {
    enabled.fill(true)
    compare.checked = false
    time.value = 200
    volts.value = offset.value = 0
    offset.oninput()
    selected.splice(0, 4, 'pb4', 'tia', 'hpf', 'adc')
    compare.onchange()
  }
  return {
    draw,
    markers,
    reset,
    update(data, demo) {
      auto = {}
      trace = data
      example = demo
      dirty = true
    },
    cursor(sample) {
      if (sample !== playHead) {
        playHead = sample
        dirty = true
      }
    },
  }
}
