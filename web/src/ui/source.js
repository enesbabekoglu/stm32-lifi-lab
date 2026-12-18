import hljs from 'highlight.js/lib/core'
import { files, locations } from 'virtual:firmware-source'
import { $ } from './icons.js'
import { sides } from './names.js'
import { START } from '../sim/channel.js'

const cache = new Map()
function listing(path) {
  if (!cache.has(path)) {
    // Highlight the whole file first, carrying multi-line comment spans across rows.
    const html = hljs.highlight(files[path], { language: 'c' }).value
    const open = []
    const rows = html.split('\n').map((line, index) => {
      const prefix = open.join('')
      for (const tag of line.match(/<span[^>]*>|<\/span>/g) || []) {
        if (tag === '</span>') open.pop()
        else open.push(tag)
      }
      return '<div data-line="' + (index + 1) + '">' + prefix + line + '</span>'.repeat(open.length) + '</div>'
    })
    cache.set(path, rows.join(''))
  }
  return cache.get(path)
}

function processor(side) {
  const panel = document.createElement('div')
  panel.className = 'processor ' + side
  panel.innerHTML = `<div class="row"><b>${sides[side]}</b>
    <select aria-label="${sides[side]} kaynak dosyası"></select>
    <small></small><button hidden>Çalışan satıra git</button></div>
    <code class="listing hljs" tabindex="0"></code><output></output>`
  $('#processors').append(panel)
  const picker = panel.querySelector('select'), code = panel.querySelector('code'),
    follow = panel.querySelector('button'), label = panel.querySelector('small'), values = panel.querySelector('output')
  for (const path of Object.keys(files)) {
    if (path.startsWith(side + '/') || (path.startsWith('common/') && !path.includes(side === 'tx' ? '_rx.' : '_tx.')))
      picker.add(new Option(path.split('/').pop(), path))
  }
  let active, selected, lastScroll = 0, current, height, lineHeight
  function load(path) {
    if (selected === path) return
    selected = picker.value = path
    code.innerHTML = listing(path)
    code.scrollLeft = code.scrollTop = lastScroll = 0
    active = null
  }
  function locate() {
    const { path, line } = locations[current]
    if (follow.hidden) load(path)
    const row = path === selected ? code.children[line - 1] : null
    if (active !== row) {
      active?.classList.remove('executing')
      row?.classList.add('executing')
      active = row
    }
    if (row && follow.hidden) {
      const y = row.offsetTop - code.scrollTop, h = row.offsetHeight
      height = code.clientHeight
      lineHeight = h
      if (y < h || y + 2 * h > height) {
        const timer = current === 'write' || current === 'prepare'
        const middle = timer && height >= (locations.prepare.line - locations.write.line + 3) * h
          ? (locations.write.line + locations.prepare.line) / 2 : line
        code.scrollTop = h * (middle - 0.5) - height / 2
      }
      lastScroll = code.scrollTop
    }
  }
  picker.onchange = () => {
    follow.hidden = false
    load(picker.value)
    locate()
  }
  code.onscroll = () => {
    if (code.clientHeight === height && active?.offsetHeight === lineHeight && Math.abs(code.scrollTop - lastScroll) > 1) follow.hidden = false
  }
  follow.onclick = () => {
    follow.hidden = true
    code.scrollLeft = 0
    locate()
  }
  return {
    reset() { follow.hidden = true; code.scrollLeft = 0 },
    update(key, state, details) {
      current = key
      const { path, line } = locations[key]
      const title = state + ' · ' + path.split('/').pop() + ':' + line
      if (label.textContent !== title) label.textContent = label.title = title
      if (values.textContent !== details) values.textContent = details
      locate()
    },
  }
}

const hex = (n, size = 2) => '0x' + n.toString(16).toUpperCase().padStart(size, '0')
const decision = {
  sync: 'Eşzamanlama bulundu', length: 'Uzunluk', data: 'Veri baytı',
  high: 'Sağlama toplamının üst baytı', crc: 'Sağlama denetimi', bit: 'Bit kararı',
}

export function sourcePanel() {
  const tx = processor('tx'), rx = processor('rx')
  function update({ packet, trace, chip, now, draft, action, result, printed, stats, finishing, checking }) {
    if (!$('#source').clientWidth) return
    const idle = chip === null
    if (!idle) {
      const index = chip >> 4, bit = 7 - ((chip >> 1) % 8), level = trace.pb4[START + chip * 8] > 0
      const next = packet.chips[chip + 1] || 0
      const detail = `frame[${index}] = ${hex(packet.frame[index])}  ·  bit ${bit}  ·  yarım bit ${chip + 1}/${packet.chips.length}  ·  PB4 = ${+level}  ·  sonraki = ${next}`
      tx.update(chip % 2 ? 'prepare' : 'write', 'Zamanlayıcı kesmesi', detail)
    } else if (action) tx.update(...action)
    else tx.update('wait', 'Satır bekleniyor', 'len = ' + new TextEncoder().encode(draft).length + '  ·  line = “' + draft + '”')
    if (stats) return rx.update('stats', 'İstatistik', stats)
    if (finishing && result) {
      const check = `Beklenen ${hex(result.expected, 4)} · Gelen ${hex(result.received, 4)}`
      if (checking) return rx.update('crc', 'Sağlama denetimi', check)
      return rx.update(result.ok ? 'print' : 'error', 'Ana döngü', check + '  ·  ' + printed)
    }
    // DMA delivers 32 samples at once. Show a summary of the last completed
    // block, never a bit or a byte from samples still being acquired.
    const phase = idle ? Math.floor(now / 600) % 4 : chip % 4
    const end = idle ? 32 * (1 + Math.floor(now / 2400) % 4) : START + (chip >> 2) * 32
    const first = end - 32
    const event = !idle && trace.events.findLast(e => e.sample < end)
    const decoded = event && event.sample >= first ? event : null
    const i = decoded?.sample ?? end - 1
    const measurement = `Örnek = ${trace.samples[i]} · Eşik ≈ ${Math.round(trace.threshold[i])}`
    const dma = 'Tampon ' + (first % 64) + '–' + (first % 64 + 31)
    let details = dma + '  ·  ' + measurement
    if (decoded) {
      details += '  ·  bit = ' + decoded.bit + (decoded.locked ? ' · eşzamanlı' : ' · arıyor')
      if (decoded.byte != null) details += ' · ' + (decoded.action === 'data' ? 'payload[' + decoded.pos + ']' : 'bayt') + ' = ' + hex(decoded.byte)
      else if (decoded.locked) details += ' · ' + hex(decoded.shift, 4)
    }
    if (phase === 0) rx.update(first % 64 ? 'full' : 'half', 'Bellek aktarım kesmesi', details)
    else if (phase === 1) rx.update('push', '32 örnek işleniyor', details)
    else if (decoded && phase === 2) rx.update('threshold', 'Uyarlanır eşik', details)
    else if (decoded) rx.update(decoded.action, decision[decoded.action], details)
    else if (phase === 2) rx.update('quiet', 'Sinyal denetimi', details)
    else rx.update('ready', 'Çerçeve bekleniyor', details)
  }
  return { update, reset() { tx.reset(); rx.reset() } }
}
