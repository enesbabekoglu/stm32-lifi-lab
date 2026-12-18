import { channels, documentNames } from './names.js'
import { marked } from 'marked'
import results from '../../../schematics/RESULTS.md?raw'
import { $ } from './icons.js'

const drawings = [
  ['tx', 'Verici'],
  ['rx', 'Alıcı'],
  ['rx_waveforms', 'Dalga şekilleri'],
  ['rx_bode', 'Frekans yanıtı'],
  ['tx_led_current', channels.led],
]

// The source index points to desktop simulation files outside the website.
// The viewer provides the figures, so don't fetch the same plots again below.
const report = marked.parse(documentNames(results
  .replace(/\| Devre \|[\s\S]*?(?=## Verici)/, '')
  .replace(/^!\[.*$/gm, '')))

export function schematics() {
  return `<div class="row sheets">
    ${[...drawings, ['results', 'Benzetim sonuçları']].map(([id, title]) =>
      `<button data-sheet="${id}">${title}</button>`).join('')}
    <div class="row magnify">
      <button aria-label="Uzaklaştır"><i data-icon="minus"></i></button>
      <button title="Ekrana sığdır" aria-label="Ekrana sığdır">100%</button>
      <button aria-label="Yakınlaştır"><i data-icon="plus"></i></button>
    </div>
  </div>
  <div id="drawing" tabindex="0" aria-label="Devre çizimi">
    <img draggable="false" alt="">
    <p hidden>Şema hazırlanıyor</p>
  </div>
  <div id="results" hidden>${report}</div>`
}

export function initSchematics(body) {
  const frame = $('#drawing'), img = frame.querySelector('img')
  const zoom = $('.magnify'), buttons = body.querySelectorAll('[data-sheet]')
  const [minus, fit, plus] = zoom.children
  let scale = 1, drag
  function resize(next = 1) {
    const x = (frame.scrollLeft + frame.clientWidth / 2) / scale
    const y = (frame.scrollTop + frame.clientHeight / 2) / scale
    scale = Math.min(5, Math.max(1, next))
    // Resize the SVG viewport itself so the browser rasterizes at the new scale.
    img.style.width = scale * 100 + '%'
    fit.textContent = '%' + Math.round(scale * 100)
    minus.disabled = scale === 1
    plus.disabled = scale === 5
    frame.classList.toggle('zoomed', scale > 1)
    frame.scrollTo(x * scale - frame.clientWidth / 2, y * scale - frame.clientHeight / 2)
  }
  minus.onclick = () => resize(scale - 0.5)
  fit.onclick = () => resize()
  plus.onclick = () => resize(scale + 0.5)
  frame.onpointerdown = (e) => {
    if (scale === 1 || e.button || e.pointerType !== 'mouse') return
    frame.setPointerCapture(e.pointerId)
    drag = [e.clientX + frame.scrollLeft, e.clientY + frame.scrollTop]
  }
  frame.onpointermove = (e) => {
    if (drag) frame.scrollTo(drag[0] - e.clientX, drag[1] - e.clientY)
  }
  frame.onlostpointercapture = () => { drag = null }
  img.onerror = () => {
    img.hidden = zoom.hidden = true
    frame.querySelector('p').hidden = false
  }
  for (const button of buttons) {
    button.onclick = () => {
      for (const b of buttons) b.setAttribute('aria-pressed', String(b === button))
      body.scrollTop = 0
      const id = button.dataset.sheet
      frame.hidden = zoom.hidden = id === 'results'
      $('#results').hidden = !frame.hidden
      if (frame.hidden) return
      frame.querySelector('p').hidden = true
      img.hidden = false
      img.alt = button.textContent
      img.src = import.meta.env.BASE_URL + 'schematics/' + id + '.svg'
      resize()
    }
  }
  buttons[0].click()
}
