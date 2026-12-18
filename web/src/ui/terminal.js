import { $, all } from './icons.js'
import { encode } from '../sim/protocol.js'
import { channel, START } from '../sim/channel.js'
import { banner } from '../models/laptop/index.js'
import { sourcePanel } from './source.js'

const example = 'STM32 Li-Fi test 0123456789'
const hex = n => '0x' + n.toString(16).toUpperCase().padStart(4, '0')
const decimal = n => n.toFixed(3).replace('.', ',')
const mv = x => Math.round(x * 3300 / 4095)
export function terminal(scene, scope, conditions) {
  const source = sourcePanel()
  const tx = $('#txLog'), rx = $('#rxLog'), msg = $('#message'), codeMessage = $('#codeMessage')
  const status = $('#status'), slow = $('#slow'), playback = $('#playback')
  let packet, trace, playing, paused, repeat, pathActive, queued, good, bad, seed
  let elapsed, previous, started, next, lit, peak, peakTime, mean, measured, checkingUntil
  let simulated = 0, lastTick = performance.now()
  let action, actionUntil, statsLine, statsUntil, printed, result, finishUntil
  const dirty = new Set(), connected = { tx: true, rx: true }
  function mirror() {
    for (const node of dirty) {
      const lines = Array.from(node.children).slice(-13).map(row => row.textContent)
      scene.lab.serial(node === tx ? 'tx' : 'rx', lines, node === tx ? msg.value : '')
    }
    dirty.clear()
  }
  function log(node, line, style = '') {
    const div = document.createElement('div')
    div.className = style
    if (line.startsWith('[')) {
      const span = document.createElement('span')
      span.textContent = line.slice(0, 4)
      div.append(span, document.createTextNode(line.slice(4)))
    } else div.textContent = line
    dirty.add(node)
    node.append(div)
    if (node.childElementCount > 150) node.firstChild.remove()
    node.scrollTop = node.scrollHeight
  }
  function showAction(key, title, values, duration = 600) {
    action = [key, title, values]
    actionUntil = performance.now() + duration
  }
  function refresh() {
    const { state, voltage, ...opts } = conditions()
    const resumeAt = playing && elapsed > 0 ? START + Math.floor(elapsed * 160) : 0
    trace = channel(packet || encode(example), state, { ...opts, seed, history: trace, resumeAt })
    pathActive = state.power && state.diode && state.hpf && state.adc && state.feedback && !trace.saturated
    scope.update(trace, !packet)
    scene.lab.sample(trace, voltage)
    if (!resumeAt) measured = START
    if (!playing) mean = average(START - 32)
    return trace
  }
  function reset() {
    packet = result = null
    for (const input of [msg, codeMessage]) clearTimeout(input.timer)
    queued = []
    repeat = playing = paused = false
    good = bad = peak = peakTime = lit = next = elapsed = actionUntil = statsUntil = finishUntil = 0
    simulated = 0
    seed = 17
    started = -Infinity
    tx.replaceChildren()
    rx.replaceChildren()
    msg.value = codeMessage.value = ''
    log(tx, banner.tx)
    log(rx, banner.rx)
    $('#count').textContent = $('#bad').textContent = 0
    status.textContent = 'Veri bekleniyor'
    source.reset()
    refresh()
  }
  function start(fresh) {
    if (fresh) {
      packet = fresh
      const len = packet.payload.length, size = packet.frame.length
      if (len < 10) log(tx, 'Not: odev en az 10 karakter istiyor')
      log(tx, `[TX] ${len} karakter -> ${size} bayt cerceve, ${size * 8} bit, ${packet.duration.toFixed(1)} ms @ 10 kbit/s (Manchester, IEEE 802.3)`)
    }
    started = simulated
    previous = performance.now()
    paused = false
    playing = true
    // Show the submit / encode / timer setup before the first interrupt in slow motion.
    elapsed = slow.checked ? (fresh ? -0.4 : -0.05) : 0
    status.textContent = connected.rx ? 'Alınıyor…' : 'Alıcı bağlı değil'
    seed++
    refresh()
  }
  function send(line) {
    if (!line || !connected.tx) return
    log(tx, '› ' + line)
    if (line === '/yardim') {
      showAction('help', 'Komut listesi', line)
      return log(tx, 'Metin + Enter (1-64 bayt)\n/test ornek gonder\n/tekrar son mesaji 100 ms arayla tekrarla/durdur\n/hiz bit hizini goster')
    }
    if (line === '/hiz') {
      showAction('speed', 'Bit hızı', 'LIFI_BITRATE = 10000')
      return log(tx, '10 kbit/s')
    }
    if (line === '/tekrar') {
      if (!packet) return log(tx, 'Once bir mesaj gonderin.')
      repeat = !repeat
      showAction('repeat', 'Tekrarlama', 'repeat = ' + Number(repeat))
      return log(tx, repeat ? 'Tekrar acik (100 ms).' : 'Tekrar kapali.')
    }
    const bytes = new TextEncoder().encode(line === '/test' ? example : line)
    if (bytes.length > 64) log(tx, 'Uyari: ilk 64 bayt gonderilecek.')
    const fresh = encode(bytes.slice(0, 64))
    if (playing || queued.length || simulated < next) {
      queued.push(fresh)
      showAction('gap', 'Çerçeve bekleniyor', 'busy = ' + Number(playing))
    } else start(fresh)
  }
  function average(i) {
    return trace.samples.subarray(i, i + 32).reduce((sum, v) => sum + v, 0) >> 5
  }
  function measure(end, now) {
    if (now - peakTime >= 1000) {
      peak = 0
      peakTime = now
    }
    for (; measured + 32 <= end; measured += 32) {
      const chunk = trace.samples.subarray(measured, measured + 32)
      peak = Math.max(peak, Math.max(...chunk) - Math.min(...chunk))
      mean = average(measured)
    }
  }
  function finish(now) {
    playing = false
    next = simulated + 6
    checkingUntil = now + (slow.checked ? 180 : 0)
    finishUntil = now + (slow.checked ? 2500 : 800)
    showAction('finish', 'Zamanlayıcı durdu', 'busy = 0 · PB4 = 0', slow.checked ? 1100 : 350)
    result = connected.rx && trace.frames[0]
    if (result?.ok) {
      printed = `[RX] (${result.payload.length} bayt, CRC OK) ${result.text}`
      log(rx, printed, 'ok')
      $('#count').textContent = ++good
      lit = simulated + 5
      status.textContent = 'Paket doğrulandı'
    } else if (result) {
      printed = `[RX] CRC hatasi (beklenen ${hex(result.expected)}, gelen ${hex(result.received)})`
      log(rx, printed, 'warn')
      $('#bad').textContent = ++bad
      status.textContent = 'Paket hatalı'
    } else if (!connected.rx) status.textContent = 'Alıcı bağlı değil'
    else status.textContent = trace.saturated ? 'Doyum · Sinyal çözülemedi' : 'Sinyal çözülemedi'
  }
  function stats() {
    if (!connected.rx) return
    const now = performance.now()
    const idleBlock = Math.floor(simulated * 5) % (START / 32) * 32
    if (!playing) mean = average(idleBlock)
    const idle = trace.samples.subarray(idleBlock, idleBlock + 32)
    const span = Math.max(simulated - peakTime > 1000 ? 0 : peak, Math.max(...idle) - Math.min(...idle))
    statsLine = `[RX] Genlik ${mv(span)} mV p-p, ortalama ${mv(mean)} mV, OK ${good}, CRC hatasi ${bad}${span < 25 ? ', sinyal yok' : ''}`
    statsUntil = now + 1000
    log(rx, statsLine)
    log(rx, `Simülasyon · Transimpedans yükselteci sabit bileşeni ${decimal(trace.dc)} V · Ortam akımı ${decimal(trace.ambientCurrent)} µA` +
      (trace.saturated ? ' · Doyumda' : trace.clipped ? ' · Anlık doyum' : ''), trace.clipped ? 'warn' : '')
  }
  function tick(now) {
    const slowMotion = slow.checked
    if (!slowMotion) paused = false
    if (!playing || !paused) simulated += Math.max(0, now - lastTick) / (slowMotion ? 500 : 1)
    lastTick = now
    if (!playing && simulated >= next) {
      if (queued.length) start(queued.shift())
      else if (repeat && simulated - started >= 100) start()
    }
    if (playing) {
      if (!paused) elapsed += Math.max(0, now - previous) / (slowMotion ? 500 : 1)
      previous = now
      measure(START + Math.min(packet.chips.length * 8, Math.floor(elapsed * 160)), simulated)
      if (elapsed >= packet.duration) finish(now)
    }
    const sending = playing && elapsed >= 0
    const chip = sending ? Math.min(packet.chips.length - 1, Math.floor(elapsed * 20)) : null
    const sample = START + chip * 8
    const on = sending && (slowMotion ? !!trace.led[sample] : !!trace.iPeak)
    if (playback.hidden === (slowMotion && sending)) playback.hidden = !(slowMotion && sending)
    if (sending && slowMotion) {
      const index = chip >> 1
      const progress = 'Bit ' + (index + 1) + ' / ' + packet.frame.length * 8
      const label = progress + ' · ' + packet.chips[index * 2 + 1] + ' · ' + (1 + chip % 2) + '/2 · LED ' + (on ? 'açık' : 'kapalı')
      if ($('#bit').textContent !== label) {
        status.textContent = progress
        $('#bit').textContent = label
        $('#bit').classList.toggle('bright', on)
      }
      const button = paused ? 'Sürdür' : 'Duraklat'
      if ($('#pause').textContent !== button) $('#pause').textContent = button
    }
    if (playing && !sending) {
      const [key, label] = elapsed < -0.3 ? ['submit', 'Satır tamamlandı'] : elapsed < -0.2 ? ['frame', 'Çerçeve kuruluyor']
        : elapsed < -0.1 ? ['checksum', 'Sağlama toplamı'] : ['start', 'Zamanlayıcı başlıyor']
      showAction(key, label, 'len = ' + packet.payload.length + ' · ' + new TextDecoder().decode(packet.payload) +
        (key === 'start' ? ' · crc = ' + hex(packet.crc) : ''))
    }
    if (dirty.size) mirror()
    scene.signal(sending, connected.rx && simulated < lit, $('#ir').checked && on, slowMotion && on ? (elapsed * 20) % 1 : null, pathActive)
    scope.cursor(sending ? sample : null)
    source.update({ packet, trace, chip, now, draft: msg.value, action: now < actionUntil && action,
      result, printed, stats: now < statsUntil && statsLine, checking: now < checkingUntil, finishing: !playing && now < finishUntil })
  }
  $('#pause').onclick = () => {
    paused = !paused
    previous = performance.now()
  }
  $('#step').onclick = () => {
    paused = true
    simulated += 0.05
    elapsed = (Math.floor(elapsed * 20) + 1.5) / 20
  }
  $('#stats').onclick = stats
  document.addEventListener('keydown', e => {
    if (e.key.toLowerCase() === 's' && !e.ctrlKey && !e.metaKey && !e.altKey &&
      !e.target.closest('input, select, textarea, dialog') && $('#terminal').clientWidth) stats()
  })
  $('#test').onclick = $('#codeTest').onclick = () => send('/test')
  for (const input of [msg, codeMessage]) {
    input.onkeydown = e => {
      if (!e.ctrlKey && !e.metaKey) scene.lab.keyDown(e.key)
    }
    input.oninput = e => {
      dirty.add(tx)
      if (e.data?.length === 1) scene.lab.keyDown(e.data)
      msg.value = codeMessage.value = input.value
      const erase = e.inputType?.startsWith('delete')
      showAction('receive', 'Seri bağlantı kesmesi', 'ch = ' + (erase ? '⌫' : e.data ?? input.value), 150)
      clearTimeout(input.timer)
      input.timer = setTimeout(() => {
        if (input.value !== msg.value || playing) return
        showAction(erase ? 'erase' : 'input', 'Satır alınıyor', 'line = “' + input.value + '”')
      }, 160)
    }
    input.form.onsubmit = e => {
      e.preventDefault()
      clearTimeout(input.timer)
      scene.lab.keyDown('Enter')
      dirty.add(tx)
      send(input.value)
      msg.value = codeMessage.value = ''
    }
  }
  all('[data-clear]').forEach(button => button.onclick = () => {
    const node = $('#' + button.dataset.clear + 'Log')
    node.replaceChildren()
    dirty.add(node)
  })
  reset()
  return {
    refresh, tick, reset,
    connect(side, on) {
      if (connected[side] === on) return
      connected[side] = on
      scene.lab.connect(side, on)
      if (side === 'tx') {
        for (const el of all('#terminal form input, #terminal form button, #source form input, #source form button, #test, #codeTest'))
          el.disabled = !on
        if (!on) {
          this.stop()
          packet = null
          msg.value = codeMessage.value = ''
        }
      } else {
        $('#stats').disabled = !on
        good = bad = peak = lit = 0
        $('#count').textContent = $('#bad').textContent = 0
      }
      status.textContent = !connected.tx ? 'Verici bağlı değil' : !connected.rx ? 'Alıcı bağlı değil' : 'Veri bekleniyor'
      const node = side === 'tx' ? tx : rx
      log(node, on ? banner[side] : 'USB bağlantısı kesildi.')
    },
    stop() {
      playing = repeat = false
      lit = 0
      queued = []
      status.textContent = 'Veri bekleniyor'
    },
  }
}
