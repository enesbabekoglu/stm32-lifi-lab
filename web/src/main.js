import { sides, partName, pinName, holeName, netName, channels } from './ui/names.js'
import { loadModels } from './models/index.js'
import { createScene, views } from './scene/index.js'
import { layout, analyze } from './circuit/netlist.js'
import { grid, translate } from './circuit/components.js'
import { iconsIn, $, all } from './ui/icons.js'
import { table, documents } from './ui/docs.js'
import { oscilloscope } from './ui/scope.js'
import { instructions, ordered, checks, followUp } from './ui/guide.js'
import { testHoles } from './scene/lab.js'
import { greeting } from './scene/upload.js'
import { encode } from './sim/protocol.js'
import { midpoint } from './sim/instruments.js'
import { channel, shieldTransmission } from './sim/channel.js'
import { terminal } from './ui/terminal.js'

const boards = layout(),
  parts = ordered(boards),
  defaults = structuredClone(parts)
const side = (p) => p.side || (boards.tx.includes(p) ? 'tx' : 'rx')
const title = (p) => partName(p, side(p))
$('#txPin').textContent = channels.pb4
$('#rxPin').textContent = boards.rx[0].names[26]
const aside = $('aside'),
  footer = $('footer'),
  tooltip = $('#tooltip')
const distance = $('#distance'),
  ambient = $('#ambient'),
  shield = $('#shield')
$('#shieldLabel').title = '25 mm siyah tüp · Dağınık ortam ışığının yaklaşık %' +
  (100 * shieldTransmission).toFixed(2).replace('.', ',') + ' kadarı geçer. Eksen üzerindeki ışık korunur.'
const cameras = $('#cameras'), instruments = $('#instruments')
const usb = { tx: true, rx: true }
const demoPacket = encode(greeting)
const nominal = analyze(boards)
const voltage = midpoint(nominal, true)
const demo = {
  trace: channel(demoPacket, nominal.state), voltage,
  idle: { trace: channel(demoPacket, { ...nominal.state, pb4: false }), voltage },
}
const off = { trace: channel(demoPacket, {}, {}), voltage: 0 }
let net = nominal,
  saved,
  step = 0,
  viewIndex = 0
const scope = oscilloscope(() => scene.invalidate(), hint)
documents()
cameras.innerHTML = views
  .map((name) => '<button>' + name + '<span class="spacer"></span><i data-icon="tick"></i></button>')
  .join('')
iconsIn()

function overlay(o) {
  cameras.style.maxHeight = Math.max(0, o.height - 82) + 'px'
  const enabled = o.view === 0 || o.view === 3 || o.view === 7
  for (const id of ['tx', 'rx']) {
    const p = o[id],
      tag = $('#' + id + 'Tag')
    tag.hidden = !!saved || !enabled || !p.visible || p.y < 110 || p.x < 60 || p.x > o.width - 60
    tag.style.left = p.x + 'px'
    tag.style.top = p.y + 'px'
  }
  const dim = $('#dimension'),
    { a, b } = o
  const len = Math.hypot(b.x - a.x, b.y - a.y)
  dim.hidden =
    !!saved || !enabled || !a.visible || !b.visible || len < 175 || !net.state.led || !net.state.diode
  const margin = Math.min(len * 0.26, Math.max(38, (len * 1.1) / Number(distance.value)))
  dim.style.left = a.x + 'px'
  dim.style.top = a.y - 8 + 'px'
  dim.style.width = len - 2 * margin - (shield.checked ? (len * 2.5) / distance.value : 0) + 'px'
  dim.style.transform = 'rotate(' + Math.atan2(b.y - a.y, b.x - a.x) + 'rad) translateX(' + margin + 'px)'
  scope.markers(o)
}
function hint(e, text) {
  tooltip.hidden = !text
  if (text) {
    tooltip.textContent = text
    tooltip.style.left = Math.min(innerWidth - tooltip.offsetWidth - 12, e.clientX + 16) + 'px'
    tooltip.style.top = Math.min(innerHeight - tooltip.offsetHeight - 12, e.clientY + 18) + 'px'
  }
}
function beneath(q) {
  if (q.type !== 'resistor' || q.mount !== 'flat') return []
  const [a, b] = q.holes.map((h) => grid.get(h))
  return [...grid]
    .filter(([, v]) => v.z === a.z && v.x > Math.min(a.x, b.x) && v.x < Math.max(a.x, b.x))
    .map(([h]) => h)
}
function valid(p, holes) {
  if (!holes || new Set(holes).size !== holes.length) return false
  const used = net[side(p)].used
  const occupied = boards[side(p)].filter((q) => q !== p && q.installed)
  const blocked = new Set(occupied.flatMap(beneath))
  if (instruments.checked && side(p) === 'rx') {
    for (const hole of testHoles) blocked.add(hole)
  }
  return (
    holes.every((h) => grid.has(h) && (!used.has(h) || used.get(h) === p.ref) && !blocked.has(h)) &&
    beneath({ ...p, holes }).every((h) => !blocked.has(h) && (!used.has(h) || used.get(h) === p.ref))
  )
}
function change(p, holes, insert) {
  if (insert && !valid(p, holes)) return
  p.holes = holes
  p.installed = insert
  scene.show(p, insert)
  evaluate()
  select(p)
}
function view(i) {
  viewIndex = i
  $('#camera span').textContent = views[i]
  ;[...cameras.children].forEach((el, index) => el.classList.toggle('chosen', index === i))
}
await loadModels()
const scene = await createScene($('#world'), boards, {
  view,
  overlay,
  hint,
  valid,
  select,
  drop: (p, h) => change(p, h, true),
})
const uart = terminal(scene, scope, () => ({
  state: net.state,
  voltage: midpoint(net, usb.rx),
  distance: +distance.value,
  ambient: +ambient.value,
  shield: shield.checked,
}))
function evaluate() {
  net = analyze(boards)
  for (const key of ['tx', 'rx']) {
    const on = usb[key] && boards[key].find(p => p.type === 'nucleo').installed
    if (!on) {
      if (key === 'rx') net.state.power = false
      else net.state.pb4 = net.state.led = false
      if (!usb[key]) net.issues.push({ side: key, refs: ['U1'], kind: 'USB kablosu çıkarıldı', detail: 'Geliştirme kartında güç yok' })
    }
    if (!saved) uart.connect(key, on)
  }
  const trace = uart.refresh()
  const lightWarning = net.state.power && trace.clipped && net.state.feedback && net.state.diode
  const n = net.issues.length + Number(lightWarning)
  $('#health').classList.toggle('warn', !!n)
  $('#health span').textContent = lightWarning ? (trace.saturated ? 'Işık doyumu' : 'Anlık doyum') : n ? n + ' bağlantı uyarısı' : 'Bağlantılar doğru'
  $('#faults').textContent = n || ''
  const checks = $('#check')
  checks.replaceChildren()
  if (lightWarning) {
    const warning = document.createElement('p')
    warning.className = 'warn'
    warning.textContent = (trace.saturated ? 'Transimpedans yükselteci doyumda. Veri kayboldu.' :
      'Transimpedans yükselteci anlık doyuma giriyor. Darbeler kırpılabilir.') +
      ' Toplam akım yaklaşık 74 µA sınırını aşıyor. Siyah tüpü tak veya ışığı azalt.'
    checks.append(warning)
  }
  if (net.state.power && net.state.diode && net.state.feedback) {
    const info = document.createElement('p')
    info.textContent = 'Ortam akımı ' + trace.ambientCurrent.toFixed(2).replace('.', ',') +
      ' µA · Transimpedans yükselteci ortalaması ' + trace.dc.toFixed(3).replace('.', ',') +
      ' V · 100 Hz dalgalanma ' + Math.round(trace.ripple * 1000) + ' mV (tepeden tepeye)'
    checks.append(info)
  }
  if (net.state.reversed)
    checks.insertAdjacentHTML('beforeend', '<p class="warn">BPW34 fotodiyot ileri kutuplu. Transimpedans yükselteci doyuma gider. İşaretli katodu 2f deliğine tak.</p>')
  if (!net.state.feedback)
    checks.insertAdjacentHTML('beforeend', '<p class="warn">Geri besleme direnci (R_F) devre dışı. Transimpedans yükselteci doyumda.</p>')
  if (!net.state.adc)
    checks.insertAdjacentHTML('beforeend', '<p class="warn">Analog-dijital çevirici girişine (A0 / PA0) sinyal ulaşmıyor.</p>')
  if (!net.state.led && usb.tx)
    checks.insertAdjacentHTML(
      'beforeend',
      '<p class="warn">Vericinin kızılötesi LED akım yolunu ve polaritesini kontrol et.</p>',
    )
  for (const issue of net.issues) {
    const btn = document.createElement('button')
    btn.innerHTML = '<b>' + sides[issue.side] + '</b>' + issue.kind + ' · ' + issue.detail
    const p = boards[issue.side].find((p) => issue.refs.includes(p.ref))
    btn.onclick = () => {
      select(p)
      scene.preset(issue.side === 'tx' ? 1 : 2)
    }
    checks.append(btn)
  }
  for (const key of ['tx', 'rx']) {
    const div = document.createElement('div')
    div.className = 'row ' + key
    div.innerHTML = '<b>' + sides[key] + '</b>'
    for (const p of boards[key]) {
      const btn = document.createElement('button')
      btn.dataset.ref = p.ref
      btn.textContent = title(p)
      btn.classList.toggle('warn', !net[key].ok(p.ref))
      btn.onclick = () => {
        select(p)
        scene.preset(key === 'tx' ? 1 : 2)
      }
      div.append(btn)
    }
    checks.append(div)
  }
  scene.invalidate()
}
function pinTable(p, guide = false) {
  const links = net[side(p)]
  return table(
    ['Bacak', 'Delik', 'Bağlantı'],
    p.holes.map((hole, i) => [
      pinName(p, i),
      holeName(hole),
      netName(guide ? p.nets[i] : p.installed ? links.link(hole) : 'Boşta'),
    ]),
  )
}
const badge = (p) => '<div class="row ' + side(p) + '"><b>' + sides[side(p)] + '</b></div>'
function equipmentPanel(p, info) {
  aside.innerHTML = `<div class="asideHead row">${badge(p)}<span class="spacer"></span><button class="icon" id="close" aria-label="Kapat"><i data-icon="close"></i></button></div>
    <div class="details"><h2>${p.title}</h2>${info ? '<h3>' + info + '</h3>' : ''}
    <p>${p.description}</p><h3>Bağlantılar ve ölçüm</h3>
    ${p.specs.map(s => '<p class="note">' + s + '</p>').join('')}</div>
    <div class="foot row"><button id="inspect">Yakından göster</button></div>`
  iconsIn(aside)
  $('#close').onclick = () => select()
  $('#inspect').onclick = () => scene.preset(p.view)
  if (p.computer) usbButton(p)
}
function usbButton(p) {
  const key = side(p)
  const button = document.createElement('button')
  button.textContent = usb[key] ? 'USB kablosunu çıkar' : 'USB kablosunu tak'
  button.id = 'usb'
  button.onclick = () => {
    usb[key] = !usb[key]
    evaluate()
    select(p)
  }
  $('aside .foot').prepend(button)
}
function select(p, info) {
  if (saved) return
  scene.select(p)
  scene.targets(p && !p.installed ? p : null)
  aside.hidden = !p
  if (!p) return
  if (p.type === 'equipment') return equipmentPanel(p, info)
  const component = p.type === 'nucleo' && info && info !== scene.info(p)
  info ??= scene.info(p)
  const specs =
    info.specs ?? (p.type === 'nucleo' ? ['STM32L011K4T6', '32 MHz', '16 kilobayt kalıcı bellek · 2 kilobayt çalışma belleği'] : [])
  const reversible = ['irLed', 'bpw34', 'electrolytic'].includes(p.type)
  const warnings = net.issues.filter((i) => i.side === side(p) && i.refs.includes(p.ref))
  aside.innerHTML = `<div class="asideHead row">${badge(p)}<span class="spacer"></span><button class="icon" id="close" aria-label="Kapat"><i data-icon="close"></i></button></div>
    <div class="details">
    <h2>${title(p)}</h2>
    ${component ? '<h3>' + info.title + '</h3>' : ''}
    <p>${info.description || p.tip}</p>
    ${component ? '<p>' + scene.info(p).description + '</p>' : ''}
    <div class="specs">${specs.map((s) => '<small>' + s + '</small>').join('')}</div>
    <h3>${p.installed ? 'Bacak bağlantıları' : 'Hedef delikler'}</h3>
    ${pinTable(p)}
    ${
      p.installed
        ? warnings.map((w) => '<p class="warn">' + w.kind + ' · ' + w.detail + '</p>').join('')
        : `<p>${p.type === 'wire' ? 'Kablonun taşımak istediğin ucunu' : 'Parçayı'} sürükleyip bir deliğe bırak veya aşağıdan hedefi seç.</p>
      <div id="edit">${p.holes
        .slice(0, p.type === 'wire' ? 2 : 1)
        .map(
          (h, i) =>
            '<label>' + pinName(p, i) + '<select aria-label="Hedef delik ' + (i + 1) + '"></select></label>',
        )
        .join('')}</div>
      <p id="invalid" class="warn" hidden>Dolu veya uyumsuz delik.</p>`
    }
    <p class="note">${p.tip}</p>
    </div>
    <div class="foot row">${reversible ? '<button id="reverse"><i data-icon="flip"></i>Ters çevir</button>' : ''}
    <button class="primary" id="mount"><i data-icon="${p.installed ? 'lift' : 'put'}"></i>${p.installed ? 'Çıkar' : 'Tak'}</button></div>`
  iconsIn(aside)
  $('#close').onclick = () => select()
  if (p.type === 'nucleo') usbButton(p)
  if (reversible) $('#reverse').onclick = () => change(p, [...p.holes].reverse(), p.installed)
  $('#mount').onclick = () => change(p, p.holes, !p.installed)
  all('#edit select').forEach((control, i) => {
    for (const h of grid.keys()) {
      const holes = p.type === 'wire' ? p.holes.with(i, h) : translate(p.holes, i, h)
      if (!holes) continue
      const opt = new Option(holeName(h), h, false, h === p.holes[i])
      opt.disabled = !valid(p, holes)
      control.add(opt)
    }
    control.onchange = () => {
      const holes = p.type === 'wire' ? p.holes.with(i, control.value) : translate(p.holes, i, control.value)
      change(p, holes, false)
    }
  })
  if (!p.installed) {
    $('#invalid').hidden = valid(p, p.holes)
    $('#mount').disabled = !valid(p, p.holes)
  }
}
function restore(data) {
  parts.forEach((p, i) => {
    Object.assign(p, structuredClone(data[i]))
    scene.show(p, p.installed)
  })
  evaluate()
}
function guideStep(index) {
  step = index
  const final = index === parts.length + 1
  const p = final ? boards.rx.find((p) => p.ref === 'D1') : parts[index - 1]
  const instruction = instructions[index - 1]
  const rx = instruction?.side === 'rx'
  const upload = instruction?.side === 'upload'
  const id = instruction?.id || ''
  aside.dataset.step = id
  parts.forEach((item, i) => {
    item.installed = i < step
    scene.show(item, item.installed, !item.installed, upload)
  })
  scene.shroud(final || upload)
  scene.lab.step(id || 'assembly', demo, off)
  scene.targets(final ? null : p)
  scene.select(p)
  const angles = { 'upload-connect': 14, 'upload-tx': 9, 'upload-rx': 10, 'upload-terminal': 10,
    'upload-boot': 9, 'upload-test': 9, 'upload-help': 10, 'upload-tools': 8 }
  const view = upload ? angles[id] : rx ? 2 : 1
  if (upload || viewIndex !== view) scene.preset(view)
  const closeup = ['upload-connect', 'upload-tx', 'upload-rx'].includes(id)
  const preview = closeup ? '<canvas id="boardDetail" width="640" height="320" aria-label="Geliştirme kartı yakından"></canvas>' : ''
  aside.innerHTML = `<div class="asideHead row">Kurulum rehberi <span class="spacer"></span><small>${upload ? 'Yazılım ' + instruction.n + ' / ' + (instructions.length - parts.length - 1) : instruction ? sides[instruction.side] + ' ' + instruction.n + ' / ' + (rx ? boards.rx.length + 1 : boards.tx.length) : '0 / ' + instructions.length}</small><button id="exit" aria-label="Rehberden çık"><i data-icon="close"></i></button></div>
    <progress value="${index}" max="${instructions.length}"></progress><div class="details">
    ${
      upload ? '<h2>' + instruction.what + '</h2>' + preview + instruction.where +
        '<button id="replay"><i data-icon="reset"></i>Adımı yeniden göster</button>' : !p
        ? `<h2>Kuruluma hazırlık</h2><p>İki boş deney tahtasıyla başla. Montaj boyunca USB kablolarını çıkar. Ön tarafta a–e, arkada f–j sıraları yer alsın.</p>
      <h3>Delikler nasıl okunur?</h3>
      <p>30f, 30. sütunun f sırasıdır. Raylarda sütun aralığına bak. Örneğin ön toprak rayında 4–5. sütun arası, bu iki sütunun tam ortasındaki mavi ray deliğidir.</p><p>17 bağlantı için 10–20 cm uzunluğunda erkek-erkek Dupont jumper kablo kullan.</p>
      <p>Vericinin ${boards.tx.length} parçasını ve alıcının ${boards.rx.length} parçasını sırayla yerleştir. Ardından ışık siperini tak ve iki karta yazılım yükle. Turkuaz halkalar hedef delikleri gösterir.</p>`
        : badge(p) +
          '<h2>' +
          (final ? 'Fotodiyot ışık siperi' : title(p)) +
          '</h2><p>' +
          instruction.what +
          '</p>' +
          (final ? '' : '<p class="note">' + instruction.where + '</p>') +
          (!final
            ? '<p>' +
              (p.type === 'bpw34' ? 'Çıkıntılı katot 2f deliğine. Pencere sola baksın.' : p.tip) +
              '</p>'
            : '') +
          (p.type === 'resistor' ? '<p class="note">' + p.color + '</p>' : '') +
          (final ? '' : pinTable(p, true)) +
          (step === boards.tx.length || final ? checks(side(p)) : '')
    }
      ${final ? followUp : ''}
    </div><div class="foot row"><button id="back" ${index ? '' : 'disabled'}><i data-icon="prev"></i>Önceki</button>
    <button class="primary" id="forward">${index === instructions.length ? 'Tamamla' : index ? 'Sonraki' : 'Başla'}<i data-icon="next"></i></button></div>`
  iconsIn(aside)
  const nextView = { 'upload-connect': [9, 2050], 'upload-boot': [10, 3200], 'upload-test': [10, 3150] }
  scene.walkthrough(id, $('#boardDetail'), nextView[id])
  if (upload) $('#replay').onclick = () => guideStep(index)
  for (const link of aside.querySelectorAll('a[href^=http]')) {
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
  }
  $('#exit').onclick = () => endGuide()
  $('#back').onclick = () => guideStep(index - 1)
  $('#forward').onclick = () => (index === instructions.length ? endGuide(true) : guideStep(index + 1))
}
function guideMode(on) {
  $('#guide').classList.toggle('chosen', on)
  $('#sim').classList.toggle('chosen', !on)
  document.body.classList.toggle('guiding', on)
  scene.setGuide(on)
  aside.hidden = !on
  footer.hidden = on
}
function endGuide(complete = false) {
  if (!saved) return
  if (complete) shield.checked = usb.tx = usb.rx = true
  delete aside.dataset.step
  const data = complete ? defaults : saved
  saved = null
  restore(data)
  if (complete) uart.reset()
  guideMode(false)
  scene.space(+distance.value)
  scene.illuminate(+ambient.value)
  scene.lab.show(instruments.checked)
  scene.shroud(shield.checked)
  select()
  scene.preset(0)
}
$('#guide').onclick = () => {
  if (saved) return
  select()
  saved = structuredClone(parts)
  uart.stop()
  guideMode(true)
  restore(defaults)
  scene.space(15)
  scene.illuminate(400)
  scene.lab.show(true)
  guideStep(0)
}
$('#sim').onclick = () => endGuide()
function tab(name) {
  footer.classList.remove('closed')
  all('[data-tab]').forEach((el) => {
    el.classList.toggle('chosen', el.dataset.tab === name)
    $('#' + el.dataset.tab).hidden = el.dataset.tab !== name
  })
  scene.invalidate()
}
all('[data-tab]').forEach((el) => (el.onclick = () => tab(el.dataset.tab)))
$('#health').onclick = () => tab('check')
$('#collapse').onclick = () => {
  footer.classList.toggle('closed')
  scene.invalidate()
}
function slider(el) {
  el.style.setProperty('--fill', ((el.value - el.min) / (el.max - el.min)) * 100 + '%')
  $('output[for="' + el.id + '"]').textContent = el.value + (el === distance ? ' cm' : ' lx')
  if (el === distance) {
    $('#dimension span').textContent = el.value + ' cm'
    scene.space(+el.value)
  } else scene.illuminate(+ambient.value)
  evaluate()
}
shield.onchange = () => {
  scene.shroud(shield.checked)
  evaluate()
}
for (const el of [distance, ambient]) {
  el.oninput = () => slider(el)
  slider(el)
}
const instrumentView = i => [11, 12, 13].includes(i)
instruments.onchange = () => {
  if (instruments.checked) {
    const part = boards.rx.find(p => p.installed && [...p.holes, ...beneath(p)].some(h => testHoles.has(h)))
    if (part) {
      instruments.checked = false
      const conflict = [...part.holes, ...beneath(part)].find(h => testHoles.has(h))
      select(part)
      scene.preset(2)
      const warning = document.createElement('p')
      warning.className = 'warn'
      warning.textContent = 'Ölçüm aletlerini bağlamak için bu deliği boşaltın · ' + holeName(conflict)
      $('aside h2').after(warning)
      return
    }
  }
  select()
  scene.lab.show(instruments.checked)
  if (!instruments.checked && instrumentView(viewIndex)) scene.preset(0)
}
$('#reset').onclick = () => {
  endGuide()
  instruments.checked = usb.tx = usb.rx = true
  scene.lab.show(true)
  select()
  restore(defaults)
  distance.value = 15
  ambient.value = 400
  shield.checked = true
  scene.shroud(true)
  $('#slow').checked = $('#ir').checked = false
  slider(distance)
  slider(ambient)
  scope.reset()
  uart.reset()
  tab('terminal')
  scene.preset(0)
}
;[...cameras.children].forEach(
  (btn, i) =>
    (btn.onclick = () => {
      if (!saved && instrumentView(i) && !instruments.checked) {
        instruments.checked = true
        instruments.onchange()
        if (!instruments.checked) {
          cameras.hidden = true
          return
        }
      }
      scene.preset(i)
      cameras.hidden = true
    }),
)
for (const [btn, menu] of [
  ['#camera', '#cameras'],
  ['#docs', '#docMenu'],
]) {
  $(btn).onclick = () => ($(menu).hidden = !$(menu).hidden)
  document.addEventListener('click', (e) => {
    if (!e.target.closest(btn + ',' + menu)) $(menu).hidden = true
  })
}
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || $('dialog').open) return
  if (!cameras.hidden || !$('#docMenu').hidden) cameras.hidden = $('#docMenu').hidden = true
  else if (scene.cancelDrag()) return
  else if (saved) endGuide()
  else select()
})
$('#plus').onclick = () => scene.zoom(0.79)
$('#minus').onclick = () => scene.zoom(1.26)
$('#center').onclick = () => scene.preset(viewIndex)
$('#expand').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    $('#expand').title = 'Tarayıcı tam ekran izni vermedi'
  }
}
document.addEventListener('fullscreenchange', () => {
  $('#expand').title = $('#expand').ariaLabel = document.fullscreenElement ? 'Tam ekrandan çık' : 'Tam ekran'
})
evaluate()
function tick(now) {
  uart.tick(now)
  scene.tick(now)
  scope.draw()
  requestAnimationFrame(tick)
}
tick(performance.now())
$('#loading').hidden = true
