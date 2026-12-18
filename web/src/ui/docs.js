import firmwareBins from 'virtual:firmware-bins'
import { $, iconsIn } from './icons.js'
import { marked } from 'marked'
import hljs from 'highlight.js/lib/core'
import c from 'highlight.js/lib/languages/c'
import 'highlight.js/styles/github-dark.css'
import bom from '../../../docs/MALZEME_LISTESI.md?raw'
import calculations from '../../../docs/HESAPLAMALAR.md?raw'
import { schematics, initSchematics } from './schematics.js'
import { downloads } from './download.js'
import { guide, uploadGuide } from './guide.js'
import explanation from '../../../CALISMA_MANTIGI.md?raw'
import tips from '../../../docs/KURULUM.md?raw'
import { signalChain, partNames, pinName, netName, documentNames } from './names.js'
import { tx } from '../circuit/tx.js'
import { rx } from '../circuit/rx.js'

import { files } from 'virtual:firmware-source'
// .bin dosyaları data: URL olarak pakete gömülür (barındırma .bin dosyası sunmuyor); indirirken çözülür.
const bins = Object.fromEntries(
  Object.entries(firmwareBins).map(([name, b64]) => [
    '../../../firmware/bin/' + name,
    'data:application/octet-stream;base64,' + b64,
  ]),
)
hljs.registerLanguage('c', c)
export function table(head, rows) {
  return (
    '<table><thead><tr>' +
    head.map((x) => '<th>' + x + '</th>').join('') +
    '</tr></thead><tbody>' +
    rows.map((row) => '<tr>' + row.map((x) => '<td>' + x + '</td>').join('') + '</tr>').join('') +
    '</tbody></table>'
  )
}
function pins() {
  const board = tx[0], amp = rx.find((p) => p.ref === 'U2')
  return (
    '<h3>' + partNames.U1 + '</h3>' +
    '<p>Verici, veriyi PB4 bacağından gönderir. Alıcı, PA0 bacağını analog-dijital çevirici girişi olarak kullanır. ' +
    'PB3 bacağı kullanıcı göstergesini (LD3) yakar. Sanal seri bağlantı (ST-LINK) için iki bacak ayrılmıştır (PA2 ve PA15). ' +
    'Bu nedenle bir analog giriş (A7) kullanılamaz. İki çift bacak varsayılan lehim bağlantılarını paylaşır (D4 ile A4, D5 ile A5).</p>' +
    table(['Geliştirme kartı bacağı', 'Verici deliği', 'Alıcı deliği'],
      board.holes.map((h, i) => [pinName(board, i), h, rx[0].holes[i]])) +
    '<h3>' + partNames.U2 + '</h3>' +
    table(['Bacak', 'Delik', 'Bağlantı'],
      amp.holes.map((h, i) => [pinName(amp, i), h, netName(amp.nets[i])]))
  )
}
function logic() {
  const wave = `<svg class="diagram" viewBox="0 0 500 116" fill="none">
  <path d="M50 28H450M50 74H450M50 14V86M130 14V86M210 14V86M290 14V86M370 14V86M450 14V86" stroke="#4b586b" stroke-dasharray="4 3"/>
  <path d="M50 74H90V28H170V74H250V28H290V74H330V28H410V74H450" stroke="#45e0c6" stroke-width="3"/>
  <g fill="#d5e2ee" text-anchor="middle" font-size="12"><text x="22" y="31">3,3 V</text><text x="22" y="78">0 V</text><text x="90" y="102">1 ↑</text><text x="170" y="102">0 ↓</text><text x="250" y="102">1 ↑</text><text x="330" y="102">1 ↑</text><text x="410" y="102">0 ↓</text></g></svg>
  `
  return '<div class="logicDoc">' + marked.parse(documentNames(explanation))
    .replace(/<pre><code>([\s\S]*?)<\/code><\/pre>/, () =>
      '<div class="chain">' + signalChain.map((node) =>
        '<span>' + node + '</span>').join(' ► ') + '</div>' + wave) + '</div>'
}
function printable() {
  return '<button id="print" class="btn"><i data-icon="print"></i>Yazdır</button>' +
    '<div id="paper">' + marked.parse(guide) + '</div>'
}
function source() {
  const paths = Object.keys(files).sort(
    (a, b) => Number(a.includes('common')) - Number(b.includes('common')) || b.localeCompare(a),
  )
  return (
    '<div class="row sources">' +
    Object.entries(bins)
      .map(([file, url]) => {
        const name = file.split('/').pop()
        return '<button class="btn"><i data-icon="download"></i>' + name + ' indir</button>'
      })
      .join('') +
    '</div><p>Vericiye tx.bin, alıcıya rx.bin kopyala. Kartı takınca beliren ST-LINK sürücüsünü seç (NOD_L011K4 veya NODE_L011K4).</p><div class="row"><select aria-label="Kaynak dosyası" id="file">' +
    paths.map((path) => '<option value="' + path + '">' + path + '</option>').join('') +
    '</select><button class="btn" id="copy">Kopyala</button><button class="btn" id="save"><i data-icon="download"></i>Kaynağı indir</button></div><div id="downloadStatus" role="status"></div><pre><code class="hljs"></code></pre>'
  )
}
function calculationGuide() {
  const text = calculations.replace(/^Osiloskopta OUTB.*$/m, `## Simülasyonda ortam ışığı

[Vishay BPW34 veri sayfasında](https://www.vishay.com/docs/81521/bpw34.pdf) 950 nm ve 1 mW/cm² için tipik akım 50 µA. 7,5 mm² alanda bu, 0,667 A/W eder. Simülasyon 940 nm için bu yakın değeri kullanır. Bu yüzden 15 cm’de 11,6 µA, 50 cm’de 1,04 µA hesaplanır. Yukarıdaki tabloda 0,6 A/W ile yaklaşık tasarım değerleri verilmiştir.

Standart A aydınlatıcısında 1.000 lx için kısa devrede 70 µA, 5 V ters gerilimde 75 µA ölçülür. 1,65 V kutuplamada yaklaşık **70 µA / 1.000 lx** varsaydık. Gerçek değer ışığın tayfına bağlıdır. Karanlıkta 0 lx, sınıfta 300–500 lx, pencere önünde 1.000–2.000 lx, güneşli bir yerde 10.000 lx ve üzerini dene.

**Siyah tüp** 25 mm uzunluğunda, iç yarıçapı 2,9 mm. Düzgün dağılmış ışığın sin²(arctan(2,9 / 25)) ≈ %1,33’ünü geçirir. Tam karşıdan gelen verici ışığını kesmez. Doğrudan tüpün içine vuran güneş ışığı için bu koruma geçerli değildir.

**Deney** — Osiloskopta filtre karşılaştırmasını açıp zamanı bölüm başına 2 ms yap. 400 lx’te siperi çıkarınca ortam akımı 0,37 µA’dan 28 µA’a, ortalama gerilim 1,658 V’tan 2,266 V’a çıkar. İlk 600 lx’i, 100 Hz’de %60 dalgalanan zayıf süzülmüş bir lambadan, fazlasını sabit gün ışığından kabul ettik. Atış gürültüsünün etkin değeri √(2qIB), örnekleme bant genişliği 80 kHz’dir.

50 cm ve 600 lx’te sipersiz /test ve /tekrar komutlarını dene. Süzgeçten geçen dalgalanma bazı bitleri bozabilir. 1.500 lx’te yükselteç sürekli doyuma girdiğinde eşzamanlama da kaybolur. Bu durumda hatalı paket sayacı bile artmayabilir. Siperi yeniden takıp karşılaştır.`)
  return marked.parse(documentNames(text))
}
export const topics = [
  ['cart', 'Malzeme listesi', () => marked.parse(documentNames(bom))],
  ['calc', 'Hesaplamalar', calculationGuide],
  ['logic', 'Çalışma mantığı', logic],
  ['cpu', 'Bacak tabloları', pins],
  ['code', 'Kaynak kod', source],
  ['tip', 'Gerçek kurulum ipuçları', () => marked.parse(documentNames(tips))],
  ['print', 'Kurulum rehberi (yazdırılabilir)', printable],
  ['circuit', 'Devre şeması', schematics],
  ['download', 'Yazılımı yükleme', () => uploadGuide],
]
export function documents() {
  const menu = $('#docMenu'),
    dialog = $('dialog'),
    body = $('dialog .body')
  menu.innerHTML = topics
    .map(([icon, title]) => '<button><i data-icon="' + icon + '"></i>' + title + '</button>')
    .join('')
  // Modal dialogs are in the browser's top layer and clip printed pages.
  window.addEventListener('beforeprint', () => {
    if (!dialog.open || !$('#paper')) return
    const copy = $('#paper').cloneNode(true)
    copy.id = 'printGuide'
    document.body.append(copy)
  })
  window.addEventListener('afterprint', () => $('#printGuide')?.remove())
  function open(i) {
    menu.hidden = true
    const [, title, content] = topics[i]
    $('dialog h2').textContent = title
    dialog.classList.toggle('schematicDialog', content === schematics)
    body.innerHTML = content()
    for (const link of body.querySelectorAll('a[href^=http]')) {
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
    }
    iconsIn(body)
    if ($('#print')) $('#print').onclick = () => window.print()
    if ($('#file')) {
      const file = $('#file')
      file.onchange = () => {
        const text = files[file.value]
        if (text == null) return
        $('dialog code').innerHTML = hljs.highlight(text, { language: 'c' }).value
        $('#downloadStatus').textContent = ''
      }
      downloads(files, bins)
      file.onchange()
    }
    dialog.showModal()
    if (content === schematics) initSchematics(body)
    body.scrollTop = 0
  }
  ;[...menu.children].forEach((button, i) => (button.onclick = () => open(i)))
  $('dialog button').onclick = () => dialog.close()
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close()
  }
}
