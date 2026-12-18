import * as T from 'three'
import { canvasMap } from './geometry.js'
import { brushes, wallpaper } from './desktop.js'

export const banner = Object.freeze({
  tx: '[TX] Li-Fi PB4/D12, 10 kbit/s. Metin + Enter veya /yardim',
  rx: '[RX] Li-Fi PA0/A0, 160 kS/s, 10 kbit/s. Istatistik icin s',
})

// UART lines for one ordinary payload (not a slash command).
export function messageLines(side, message) {
  const n = new TextEncoder().encode(message).length
  if (!n || n > 64) throw new RangeError('Mesaj 1–64 bayt olmalı')
  const bytes = n + 9
  return side === 'rx'
    ? ['[RX] (' + n + ' bayt, CRC OK) ' + message]
    : [
        message,
        ...(n < 10 ? ['Not: odev en az 10 karakter istiyor'] : []),
        '[TX] ' +
          n +
          ' karakter -> ' +
          bytes +
          ' bayt cerceve, ' +
          bytes * 8 +
          ' bit, ' +
          ((bytes * 8) / 10).toFixed(1) +
          ' ms @ 10 kbit/s (Manchester, IEEE 802.3)',
      ]
}

const drive = 'NOD_L011K4 (E:)'
const clamp = (v) => Math.min(1, Math.max(0, v))

function painter(c, side) {
  const { ink, grey, blue, white, rect, text, line, card, icon, desktop } = brushes(c)
  const bg = wallpaper()
  function frame(x, y, w, h, id, title) {
    card(x, y, w, h)
    rect(x, y, w, 65, '#e9eff8', [16, 16, 0, 0])
    icon(id, x + 37, y + 33, 31)
    text(title, x + 66, y + 34, 24, ink, 500)
    c.save()
    c.translate(x + w - 175, y + 33)
    line('M0 1 H17 M69 -7 h15 v15 h-15 Z M137 -8 l16 16 m-16 0 l16 -16')
    c.restore()
  }
  function explorer(board, state) {
    const x = board ? 1035 : 160,
      y = board ? 295 : 161,
      w = 831,
      h = 604
    const title = board ? drive : 'İndirilenler',
      id = board ? 'drive' : 'download'
    frame(x, y, w, h, id, title)
    rect(x + 18, y + 80, w - 36, 52, '#f4f7fb', 8, '#dbe0e8')
    text('←    ↑', x + 38, y + 105, 26)
    icon(id, x + 167, y + 106, 30)
    text('Bu bilgisayar    ›    ' + title, x + 199, y + 107, 22)
    icon('search', x + w - 53, y + 105, 25)
    text(
      '＋   Yeni       |       Kes      Kopyala      Yapıştır      |      Sırala  ⌄      Görünüm  ⌄',
      x + 27,
      y + 170,
      20,
    )
    rect(x, y + 201, w, 1, '#d7dde6')
    rect(x + 215, y + 201, 1, 349, '#d7dde6')
    const nav = [
      ['pc', 'Bu bilgisayar'],
      ['folder', 'Masaüstü'],
      ['download', 'İndirilenler'],
      ['folder', 'Belgeler'],
    ]
    if (state.drive) nav.push(['drive', 'NOD_L011K4'])
    nav.forEach(([sym, label], i) => {
      const v = y + 242 + 55 * i
      if (id === sym) rect(x + 10, v - 23, 195, 46, '#e5effb', 6)
      icon(sym, x + 36, v, 28)
      text(label, x + 61, v + 1, 19)
    })
    text('Ad   ⌃', x + 246, y + 230, 20, grey)
    text('Tür', x + 496, y + 230, 20, grey)
    text('Boyut', x + 794, y + 230, 20, grey, 400, 'right')
    rect(x + 216, y + 254, w - 216, 1, '#d7dde6')
    const files = board
      ? [
          ['file', 'DETAILS.TXT', 'Metin belgesi', ''],
          ['browser', 'MBED.HTM', 'HTML belgesi', ''],
        ]
      : [
          ['bin', 'tx.bin', 'BIN dosyası', '3 024 bayt'],
          ['bin', 'rx.bin', 'BIN dosyası', '2 940 bayt'],
        ]
    if (board && state.drag != null) rect(x + 225, y + 260, w - 234, 275, '#f2f8ff', 6, '#87beef')
    files.forEach(([sym, file, type, size], i) => {
      const v = y + 289 + 63 * i
      if (!board && (state.drag != null || state.copy != null) && file === state.file)
        rect(x + 224, v - 29, w - 233, 58, '#d9edff', 6)
      icon(sym, x + 256, v, 39)
      text(file, x + 290, v + 1, 24)
      text(type, x + 496, v + 1, 21, grey)
      text(size, x + 796, v + 1, 21, grey, 400, 'right')
    })
    rect(x, y + h - 52, w, 1, '#d7dde6')
    text('2 öğe', x + 24, y + h - 25, 20, grey)
  }

  function terminal({ port = 'COM5', lines = [], input = '', caret = true, showBanner = true }) {
    const x = 168,
      y = 131,
      w = 1618,
      h = 838
    frame(x, y, w, h, 'terminal', port + ' · 115200 baud · 8N1 — Seri terminal')
    text('Dosya      Düzen      Ayarlar      Bağlantı      Pencere      Yardım', x + 26, y + 94, 22)
    rect(x, y + 123, w, h - 179, '#0c111b')
    const font = 'Menlo, "SFMono-Regular", Consolas, "Liberation Mono", monospace'
    const size = 28
    c.font = size + 'px ' + font
    const advance = c.measureText('M').width
    const cols = Math.floor((w - 64) / advance)
    const rows = []
    for (const str of [...(showBanner ? [banner[side]] : []), ...lines, input]) {
      for (const line of str.split(/\r?\n/)) {
        for (let i = 0; i < line.length; i += cols) rows.push(line.slice(i, i + cols))
        if (!line.length) rows.push('')
      }
    }
    if (rows.at(-1).length === cols) rows.push('')
    const visible = rows.slice(-13)
    visible.forEach((s, i) => {
      const current = i === visible.length - 1,
        v = y + 170 + i * 47
      const color = s.startsWith('[RX] (')
        ? '#79efba'
        : s.startsWith('[TX] ') || s === banner.rx
          ? '#8cd8ff'
          : '#f1f5fb'
      text(s, x + 30, v, size, color, 400, 'left', font)
      if (caret && current) rect(x + 30 + advance * s.length, v - 18, 3, 35, white)
    })
    rect(x + 29, y + h - 35, 14, 14, '#089760', 7)
    text(
      'Bağlı      ' + port + '     |     115200 baud     |     8 veri biti, eşlik yok, 1 dur biti',
      x + 58,
      y + h - 27,
      21,
      grey,
    )
    text('UTF-8', x + w - 33, y + h - 27, 21, grey, 400, 'right')
  }
  function devices(port) {
    frame(445, 172, 1100, 735, 'pc', 'Aygıt Yöneticisi')
    text('Dosya      Eylem      Görünüm      Yardım', 475, 272)
    rect(445, 302, 1100, 1, '#ccd1da')
    const items = [
      'DİZÜSTÜ',
      'Ağ bağdaştırıcıları',
      'Bağlantı noktaları (COM ve LPT)',
      'STMicroelectronics STLink Virtual COM Port (' + port + ')',
      'Disk sürücüleri',
      'Ekran bağdaştırıcıları',
      'Evrensel Seri Veri Yolu denetleyicileri',
      'Klavyeler',
      'Monitörler',
    ]
    items.forEach((str, i) => {
      const y = 346 + i * 62,
        x = i === 0 ? 475 : i === 3 ? 585 : 530
      if (i === 3) rect(x - 9, y - 25, 862, 50, '#d7ecff', 5)
      else text(i === 0 || i === 2 ? '⌄' : '›', x, y, 26, grey)
      icon([0, 5, 8].includes(i) ? 'pc' : 'drive', x + 49, y, 33)
      text(str, x + 83, y + 1, 25)
    })
  }
  function pointer({ pointer, drag, file, drive: mounted }) {
    const p = clamp(drag ?? 0)
    const y0 = file === 'tx.bin' ? 450 : 513
    const x = pointer?.x ?? 446 + 1024 * p,
      y = pointer?.y ?? y0 + (773 - y0) * p + 105 * Math.sin(p * Math.PI)
    if (drag != null) {
      c.globalAlpha = 0.84
      icon('bin', x + 12, y - 59, 90)
      c.globalAlpha = 1
      const overDrive = mounted && x >= 1035 && x < 1866 && y >= 295 && y < 899
      const label = overDrive ? '＋   ' + drive + ' içine kopyala' : file
      const w = overDrive ? 407 : 111
      const left = x + w + 32 > 1920 ? x - w - 8 : x + 20
      rect(left, y + 29, w, 49, white, 6, '#9cacbf')
      text(label, left + 15, y + 54, 22, blue, 500)
    }
    c.save()
    c.translate(x, y)
    c.shadowColor = '#0008'
    c.shadowBlur = 5
    const shape = 'M0 0 L0 36 L9 28 L16 43 L23 40 L16 25 L29 25 Z'
    line(shape, white, 1, true)
    line(shape, '#101627', 2.3)
    c.restore()
  }

  return function render(s) {
    rect(0, 0, 1920, 1200, '#000')
    if (s.power === 'off') return
    if (s.power === 'booting') {
      for (let i = -1; i <= 1; i++)
        rect(951 + i * 32, 495 + Math.abs(i) * 19, 18, 79 - Math.abs(i) * 38, white, 9)
      for (let i = 0; i < 10; i++) {
        const a = (s.phase ?? 0) * Math.PI * 2 + i * 0.48
        c.globalAlpha = 0.1 + i * 0.1
        rect(955 + 33 * Math.cos(a), 835 + 33 * Math.sin(a), 10, 10, white, 5)
      }
      c.globalAlpha = 1
      return
    }
    desktop(s, bg)
    if (s.downloads) explorer(false, s)
    if (s.drive) explorer(true, s)
    if (s.copy != null) {
      const percent = Math.round(100 * clamp(s.copy))
      frame(589, 412, 742, 300, 'folder', 'Dosya kopyalama')
      text(s.file + ' kopyalanıyor… %' + percent, 625, 535, 32, ink, 500)
      text('İndirilenler    →    ' + drive, 625, 584, 24, grey)
      rect(625, 627, 670, 24, '#e4ebee', 5)
      rect(625, 627, 6.7 * percent, 24, '#13a259', 5)
    }
    if (s.terminal) terminal({ port: s.port, ...s.terminal })
    if (s.device) devices(s.port ?? 'COM5')
    if (s.usb) {
      card(1151, 936, 738, 148, '#f6faff')
      icon('drive', 1204, 1011, 52)
      text('Otomatik Kullan', 1255, 980, 21, grey)
      const action =
        s.usb === 'disconnect' ? 'ayrıldı' : s.usb === 'reconnect' ? 'yeniden bağlandı' : 'bağlandı'
      text('USB sürücüsü ' + action + ' · ' + drive, 1255, 1033, 23, ink, 500)
      text('×', 1845, 977, 26, grey)
    }
    if (s.pointer || s.drag != null) pointer(s)
  }
}

export function createScreen(side) {
  const map = canvasMap(1920, 1200)
  const paint = painter(map.image.getContext('2d', { alpha: false }), side)
  // The dielectric specular lobe supplies the glass Fresnel in the same pass.
  const material = new T.MeshPhysicalMaterial({
    color: 0x020305,
    roughness: 0.23,
    specularIntensity: 0.14,
    emissive: 0xffffff,
    emissiveIntensity: 1.22,
    emissiveMap: map,
  })
  let state, previous
  function setState(next = {}) {
    const value = { power: 'desktop', file: side + '.bin', ...next }
    const key = JSON.stringify(value, (_, v) =>
      v && typeof v === 'object' && !Array.isArray(v)
        ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
        : v,
    )
    if (key === previous) return false
    state = JSON.parse(key)
    paint(state)
    map.needsUpdate = true
    previous = key
    return true
  }
  setState()
  return {
    material,
    setState,
    get state() {
      return structuredClone(state)
    },
  }
}
