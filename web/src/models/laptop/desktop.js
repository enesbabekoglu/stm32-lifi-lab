// Static wallpaper is drawn once, independently of the film's clock.
export function wallpaper() {
  const canvas = document.createElement('canvas')
  canvas.width = 1920
  canvas.height = 1200
  const c = canvas.getContext('2d')
  function gradient(coords, colors) {
    const g = c.createLinearGradient(...coords)
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
    return g
  }
  c.fillStyle = gradient([460, 0, 1410, 1130], ['#132141', '#244992', '#8ad3ed', '#f9ddc6'])
  c.fillRect(0, 0, 1920, 1200)
  function wave(path, coords, colors) {
    const curve = new Path2D(path + ' L2200 1500 H-200 Z')
    c.fillStyle = gradient(coords, colors)
    c.fill(curve)
    c.strokeStyle = '#c0f5ff72'
    c.lineWidth = 1.6
    c.stroke(curve)
  }
  wave(
    'M-100 1140 C720 1010 860 -100 1540 99 S1940 340 2130 280',
    [1110, 171, 1520, 624],
    ['#f4e8eb', '#cabfe8', '#717fe4', '#051361', '#4880ee'],
  )
  wave(
    'M-100 1100 C840 1150 1040 94 1530 228 S1820 690 2120 570',
    [1120, 388, 1480, 732],
    ['#90e1ff', '#377dff', '#052eaa', '#081052', '#090e38'],
  )
  wave(
    'M-100 858 C664 1100 752 90 1182 180 S1322 900 2130 635',
    [833, 346, 1195, 570],
    ['#99efff', '#388cff', '#1142db', '#0e269a', '#080f51'],
  )
  wave(
    'M-100 808 C569 1160 816 63 1162 177 C1484 284 1216 921 2100 618',
    [1142, 183, 1449, 773],
    ['#72d9ff', '#10369e', '#071354', '#0d1f6d', '#416bea'],
  )
  wave(
    'M-100 836 C622 1136 861 -20 1152 209 C1306 332 1077 1104 2100 598',
    [844, 393, 1182, 688],
    ['#54c6fc', '#2080ff', '#1231a5', '#080c3f', '#112898'],
  )
  wave(
    'M-100 585 C566 1281 1131 -130 1097 426 S1614 1031 2110 376',
    [817, 390, 1031, 890],
    ['#2158d5', '#60d8ff', '#1182ea', '#1132bd', '#080e4e'],
  )
  wave(
    'M-100 632 C647 1432 1055 -20 1051 607 S1868 697 2110 302',
    [800, 578, 1068, 1087],
    ['#81e8ff', '#2665ea', '#152485', '#081049', '#2144a1'],
  )
  wave(
    'M-100 1108 C751 1376 724 558 1363 724 S1993 898 2100 820',
    [1052, 712, 1176, 1181],
    ['#fff0ea', '#ffb293', '#ce6275', '#583586', '#121859'],
  )
  wave(
    'M-100 980 C655 1481 887 622 1398 796 S1758 922 2110 884',
    [1091, 777, 1177, 1180],
    ['#f8d5ff', '#9986f0', '#524ccf', '#282497', '#121565'],
  )
  wave(
    'M-100 1155 C491 1479 955 724 1500 892 S1883 965 2070 912',
    [1260, 851, 1250, 1220],
    ['#61abff', '#2e6fee', '#0e3099', '#0d1d59'],
  )
  return canvas
}

export function brushes(c) {
  const ink = '#202535',
    grey = '#455263',
    blue = '#0866c6',
    white = '#fff'
  function rect(x, y, w, h, color, r = 0, edge) {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fillStyle = color
    c.fill()
    if (edge) {
      c.strokeStyle = edge
      c.lineWidth = 1.5
      c.stroke()
    }
  }
  function text(str, x, y, size = 22, color = ink, weight = 400, align = 'left', font = 'Arial, sans-serif') {
    c.fillStyle = color
    c.font =
      (weight === 400 && color !== white && !font.includes('mono') ? 600 : weight) + ' ' + size + 'px ' + font
    c.textAlign = align
    c.textBaseline = 'middle'
    c.fillText(str, x, y)
  }
  function line(path, color = ink, width = 2, fill = false) {
    c.lineCap = c.lineJoin = 'round'
    const p = new Path2D(path)
    if (fill) {
      c.fillStyle = color
      c.fill(p)
    } else {
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke(p)
    }
  }
  function card(x, y, w, h, color = white) {
    c.save()
    c.shadowColor = '#02082266'
    c.shadowBlur = 42
    c.shadowOffsetY = 18
    rect(x, y, w, h, color, 16)
    c.restore()
    rect(x, y, w, h, 'transparent', 16, '#131e3e33')
  }
  function icon(name, x, y, s = 32) {
    c.save()
    c.translate(x - s / 2, y - s / 2)
    c.scale(s / 40, s / 40)
    switch (name) {
      case 'folder':
        rect(1, 5, 18, 13, '#df9323', 3)
        rect(1, 9, 38, 27, '#e89a1b', 4)
        rect(4, 12, 32, 15, '#fffbf1', 2)
        rect(1, 16, 38, 20, '#ffca43', 3)
        rect(17, 29, 14, 3, '#d59013', 1)
        break
      case 'drive':
        rect(1, 7, 38, 26, '#aebcca', 5)
        rect(1, 19, 38, 14, '#586574', 4)
        rect(6, 24, 14, 3, '#303646', 1)
        rect(30, 24, 4, 4, '#6cfcb1', 2)
        break
      case 'download':
        rect(2, 2, 36, 36, '#138b86', 18)
        line('M20 9 V25 M13 18 L20 25 L27 18 M12 30 H28', white, 3)
        break
      case 'pc':
        rect(1, 4, 38, 26, '#324358', 3)
        rect(4, 7, 32, 20, '#3db0e7', 1)
        line('M20 32 V36 M12 36 H28', '#b7c4d1', 4)
        break
      case 'terminal':
        rect(1, 4, 38, 32, '#202633', 5, '#636f86')
        line('M9 13 L16 20 L9 27 M20 27 H29', white, 3)
        break
      case 'browser':
        rect(1, 1, 38, 38, '#078be1', 19)
        line('M26 10 L23 23 L14 30 L17 17 Z', white, 2, true)
        break
      case 'start':
        for (let i = 0; i < 9; i++) rect(4 + (i % 3) * 12, 4 + Math.floor(i / 3) * 12, 8, 8, blue, 3)
        break
      case 'search':
        rect(4, 4, 24, 24, 'transparent', 12, ink)
        line('M25 25 L36 36', ink, 3)
        break
      case 'bin':
      case 'file':
        rect(6, 1, 28, 38, '#f7fbff', 3, '#899cba')
        line('M24 2 V11 H33', '#899cba', 2)
        rect(2, 17, 34, 16, name === 'bin' ? '#5065cd' : '#2395b4', 2)
        text(name === 'bin' ? 'BIN' : 'TXT', 19, 26, 12, white, 700, 'center')
        break
      case 'binEmpty':
        line('M7 10 L11 38 H29 L33 10 Z', '#e1eff9', 1, true)
        line('M5 6 H35 M16 2 H24', white, 3)
        line('M15 17 L16 31 M25 17 L24 31', '#90adc4', 2)
        break
    }
    c.restore()
  }

  function desktop(state, bg) {
    c.drawImage(bg, 0, 0)
    ;[
      ['pc', 'Bu bilgisayar'],
      ['binEmpty', 'Geri Dönüşüm', 'Kutusu'],
      ['folder', 'İndirilenler'],
      ['terminal', 'Seri terminal'],
    ].forEach(([id, a, b], i) => {
      const y = 72 + i * 155
      c.save()
      c.shadowBlur = 5
      c.shadowColor = '#00102b'
      icon(id, 88, y, 66)
      text(a, 88, y + 57, 21, white, 400, 'center')
      if (b) text(b, 88, y + 82, 21, white, 400, 'center')
      c.restore()
    })
    rect(0, 1118, 1920, 82, '#eef4fff5')
    const apps = ['start', 'search', 'folder', 'browser', 'terminal']
    if (state.device) apps.push('pc')
    apps.forEach((id, i) => {
      const x = 960 + 76 * (i - (apps.length - 1) / 2)
      if (
        (id === 'folder' && (state.downloads || state.drive)) ||
        (id === 'terminal' && state.terminal) ||
        id === 'pc'
      ) {
        rect(x - 31, 1127, 62, 64, '#fff', 10)
        rect(x - 16, 1186, 32, 5, blue, 3)
      }
      icon(id, x, 1159, 41)
    })
    text('TUR', 1532, 1160, 19)
    line(
      'M1481 1162 l8 -8 8 8 M1601 1153 q14 -12 28 0 M1606 1159 q9 -8 18 0 M1612 1165 q3 -3 6 0 M1650 1156 h5 l6 -6 v19 l-6 -6 h-5 Z M1666 1154 q6 5 0 11 M1670 1150 q10 9 0 19',
      ink,
      2.8,
    )
    rect(1697, 1150, 29, 17, 'transparent', 4, ink)
    rect(1700, 1153, 21, 11, ink, 2)
    rect(1728, 1155, 3, 7, ink, 1)
    text(state.clock ?? '14:32', 1850, 1144, 21, ink, 400, 'right')
    text(state.date ?? '18.12.2026', 1850, 1173, 20, ink, 400, 'right')
    line(
      'M1870 1166 Q1874 1161 1874 1153 A8 8 0 0 1 1890 1153 Q1890 1161 1894 1166 Z M1880 1171 H1884',
      ink,
      2,
    )
  }
  return { ink, grey, blue, white, rect, text, line, card, icon, desktop }
}
