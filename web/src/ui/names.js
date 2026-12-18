const colors = { red: 'Kırmızı', black: 'Siyah', yellow: 'Sarı', white: 'Beyaz', orange: 'Turuncu', green: 'Yeşil' }
export const jumperName = (color) => colors[color] + ' erkek-erkek Dupont jumper kablo'

export const sides = { tx: 'Verici', rx: 'Alıcı' }
export const partNames = {
  U1: 'STM32 NUCLEO-L011K4 geliştirme kartı',
  U2: 'MCP6022 çift işlemsel yükselteç',
  Q1: '2N2222A NPN transistör',
  irLed: 'TSAL6200 kızılötesi LED',
  bpw34: 'BPW34 fotodiyot',
  R_B: 'Transistör taban direnci',
  R_BE: 'Taban-emetör çekme direnci',
  R_LED: 'Kızılötesi LED akım sınırlama direnci',
  C1: 'Besleme tampon kondansatörü',
  C2: 'Besleme dekuplaj kondansatörü',
  R_F: 'Geri besleme direnci',
  C_F: 'Geri besleme kondansatörü',
  R_D1: 'Orta nokta bölücü direnci (üst)',
  R_D2: 'Orta nokta bölücü direnci (alt)',
  C_mid: 'Orta nokta tampon kondansatörü',
  C_mid2: 'Orta nokta dekuplaj kondansatörü',
  C_dec: 'İşlemsel yükselteç besleme dekuplaj kondansatörü',
  C_HPF: 'Yüksek geçiren filtre kondansatörü',
  R_HPF: 'Yüksek geçiren filtre direnci',
  R1: 'Kazanç katı orta nokta direnci',
  R2: 'Kazanç katı geri besleme direnci (paralel çiftin 1.si)',
  R3: 'Kazanç katı geri besleme direnci (paralel çiftin 2.si)',
  R_ADC: 'Analog-dijital çevirici giriş süzgeci direnci',
  C_ADC: 'Analog-dijital çevirici giriş süzgeci kondansatörü',
}

const routes = {
  tx: {
    W1: '5 V besleme → arka besleme rayı',
    W2: 'kartın toprak bacağı → arka toprak rayı',
    W3: 'kartın toprak bacağı → ön toprak rayı',
    W4: 'veri çıkışı → transistör taban direnci',
    W5: 'transistör emetörü → ön toprak rayı',
  },
  rx: {
    W1: 'fotodiyot anodu → ön toprak rayı',
    W2: 'fotodiyot katodu → transimpedans yükselteci girişi',
    W3: 'işlemsel yükseltecin toprak bacağı → ön toprak rayı',
    W4: 'işlemsel yükseltecin besleme bacağı → arka besleme rayı',
    W5: '9. sütunun arka yarısı → arka toprak rayı',
    W6: 'orta nokta gerilimi → kazanç katı ve yüksek geçiren filtre',
    W7: 'transimpedans yükselteci çıkışı → yüksek geçiren filtre',
    W8: 'giriş süzgeci → analog-dijital çevirici girişi',
    W9: '3,3 V besleme → ön besleme rayı',
    W10: 'kartın toprak bacağı → ön toprak rayı',
    W11: 'ön besleme rayı → arka besleme rayı',
    W12: 'kartın toprak bacağı → arka toprak rayı',
  },
}

export function partName(p, side) {
  const { type, ref, value } = p
  if (type === 'wire') return jumperName(p.color) + ' · ' + routes[side][ref] + ' (' + ref + ')'
  const name = partNames[ref] || partNames[type] || value
  const rated = ['resistor', 'ceramic', 'electrolytic'].includes(type)
  return name + ' (' + ref + (rated ? ', ' + value : '') + ')'
}

const nets = {
  GND: 'Toprak (GND)',
  '+3V3': '3,3 V besleme',
  '+5V': '5 V besleme',
  Vmid: '1,65 V orta nokta gerilimi',
  TIA_IN: 'Transimpedans yükselteci girişi',
  TIA_OUT: 'Transimpedans yükselteci çıkışı (MCP6022 B kanalı, 7. bacak)',
  HPF: 'Yüksek geçiren filtre çıkışı',
  'INA−': 'Kazanç katının eviren girişi',
  OUTA: 'Kazanç katı çıkışı (MCP6022 A kanalı, 1. bacak)',
  ADC: 'Analog-dijital çevirici girişi (A0 / PA0)',
  LED_A: 'Kızılötesi LED anodu',
  LED_K: 'Kızılötesi LED katodu ve transistör kolektörü',
  DATA: 'Verici veri çıkışı (PB4 / D12)',
  BASE: 'Transistör tabanı',
  RST: 'Sıfırlama (RST)',
  AREF: 'Analog referans gerilimi (AREF)',
  VIN: 'Harici besleme girişi (VIN)',
  D4: 'Ortak sayısal ve analog hat (D4 / A4)',
  D5: 'Ortak sayısal ve analog hat (D5 / A5)',
  D7: 'Bağlı olmayan bacak (D7)',
  D8: 'Bağlı olmayan bacak (D8)',
}
export function netName(key) {
  return key.split(' / ').map((n) => {
    if (nets[n]) return nets[n]
    if (/^[AD]\d+$/.test(n)) return (n[0] === 'A' ? 'Analog' : 'Sayısal') + ' hat (Arduino ' + n + ')'
    return n
  }).join(' / ')
}

const rails = {
  'F-GND': 'ön toprak rayı', 'B-GND': 'arka toprak rayı',
  'F+': 'ön besleme rayı', 'B+': 'arka besleme rayı',
}
export function holeName(h) {
  const [rail, at] = h.split('@')
  if (!rails[rail]) return h
  return rails[rail] + (at ? ', ' + (at - 0.5) + '–' + (+at + 0.5) + '. sütun arası' : '')
}

export function headerPin(label, processor, socket) {
  if (processor === 'NC') return 'Bağlı olmayan bacak (Arduino ' + label + ', ' + socket + ')'
  if (/^[AD]\d+$/.test(label)) return processor + ' bacağı (Arduino ' + label + ', ' + socket + ')'
  return netName(label).replace(/ \(.*\)$/, '') + ' (' + label + ', ' + socket + ')'
}

const legs = {
  dip8: ['A kanalı çıkışı', 'A kanalı eviren girişi', 'A kanalı evirmeyen girişi', 'Toprak',
    'B kanalı evirmeyen girişi', 'B kanalı eviren girişi', 'B kanalı çıkışı', 'Pozitif besleme'],
  to92: ['Emetör (E)', 'Taban (B)', 'Kolektör (C)'],
  electrolytic: ['Artı bacak (+)', 'Eksi bacak (−)'],
  wire: ['Birinci erkek uç', 'İkinci erkek uç'],
}
export function pinName(p, i) {
  if (p.type === 'dip8') return legs.dip8[i] + ' (' + (i + 1) + '. bacak, ' + p.names[i].split('·')[1] + ')'
  if (legs[p.type]) return legs[p.type][i]
  if (['ceramic', 'resistor'].includes(p.type)) return (i + 1) + '. bacak'
  return p.names[i]
}

export const channels = {
  pb4: headerPin('D12', 'PB4', 'CN3-15'),
  led: 'Kızılötesi LED akımı',
  tia: nets.TIA_OUT,
  hpf: nets.HPF,
  out: nets.ADC,
  adc: 'Analog-dijital çevirici örnekleri ve karar eşiği',
  bits: 'Çözülen bitler',
}

export const boardParts = {
  USB: 'Mikro USB-B bağlantısı (CN1)',
  U1: 'ST890 güç anahtarı (U1)',
  U2: 'STM32L011K4T6 mikrodenetleyici (U2)',
  U3: '3,3 V gerilim düzenleyici (U3)',
  U5: 'Programlama ve hata ayıklama işlemcisi (ST-LINK, U5)',
  B1: 'Sıfırlama düğmesi (B1)',
  LD1: 'Haberleşme göstergesi (LD1)',
  LD2: 'Güç göstergesi (LD2)',
  LD3: 'Kullanıcı göstergesi (LD3)',
  shunt: 'Çıkarılabilir bağlantı başlığı (CN3)',
  CN3: 'Sayısal bacaklar (CN3)',
  CN4: 'Analog giriş ve besleme bacakları (CN4)',
  JP1: 'Akım ölçüm bağlantısı (JP1)',
}

// Expand notation in the simulator's copy of the shared Markdown. Keep file
// names, terminal examples, source snippets, URLs and parenthetical codes intact.
const terms = {
  TX: sides.tx, RX: sides.rx, GND: nets.GND, Vmid: nets.Vmid,
  '+3V3': nets['+3V3'], '+5V': nets['+5V'],
  TIA: 'Transimpedans yükselteci', TIA_OUT: 'Transimpedans yükselteci çıkışı',
  OUTB: 'Transimpedans yükselteci çıkışı', HPF: 'Yüksek geçiren filtre',
  ADC: 'Analog-dijital çevirici', DC: 'Sabit bileşen', AC: 'Alternatif akım',
  'op-amp': 'işlemsel yükselteç', 'Op-amp': 'İşlemsel yükselteç',
  U2A: 'MCP6022 A kanalı', U2B: 'MCP6022 B kanalı',
  Q1: partNames.Q1 + ' (Q1)', GBW: 'Kazanç-bant genişliği çarpımı',
  CRC: 'Döngüsel artıklık denetimi', 'CRC-16': '16 bit döngüsel artıklık denetimi (CRC-16)',
  UART: 'Asenkron seri bağlantı', DMA: 'Doğrudan bellek erişimi', TIM2: 'İkinci zamanlayıcı (TIM2)',
  'IR LED': 'Kızılötesi LED', "IR LED'in": 'Kızılötesi LED’in', IR: 'Kızılötesi',
  LED: 'Kızılötesi LED', "LED'in": 'Kızılötesi LED’in', "LED'i": 'Kızılötesi LED’i',
  "USART2'sine": 'ikinci seri haberleşme birimine (USART2)',
  'E-B-C': 'emetör, taban, kolektör', 'C-B-E': 'kolektör, taban, emetör',
  'F-GND@4.5': holeName('F-GND@4.5'),
}
for (const ref of Object.keys(partNames)) {
  if (/^[RC]/.test(ref)) terms[ref] = partNames[ref] + ' (' + ref + ')'
}

// Some Turkish endings change with the expanded noun.
Object.assign(terms, {
  "GND'ye": 'toprağa', "GND'yi": 'toprak bacağını', "GND'sine": 'toprak bacağına',
  "GND'dir": 'topraktır', "GND'sini": 'toprağını',
  "op-amp'ın": 'işlemsel yükseltecin', "Op-amp'ın": 'İşlemsel yükseltecin',
  "op-amp'ı": 'işlemsel yükselteci', "RX'te": 'Alıcıda',
  "DC'si": 'sabit bileşeni', "DC'yi": 'sabit bileşeni',
  "Vmid'e": 'orta nokta gerilimine', "Vmid'in": 'orta nokta geriliminin',
  "OUTB'nin": 'transimpedans yükselteci çıkışının',
  "HPF'yi": 'yüksek geçiren filtre çıkışını', "HPF'ninki": 'filtre çıkışınınki',
  "HPF'nin": 'yüksek geçiren filtrenin', "ADC'nin": 'analog-dijital çeviricinin',
  "ADC'yi": 'analog-dijital çeviriciyi', "ADC'de": 'analog-dijital çeviricide',
  "TIA'da": 'transimpedans yükseltecinde', "C_F'yi": 'geri besleme kondansatörünü (C_F)',
  "U2A'nın": 'MCP6022 A kanalının', "U2A'da": 'MCP6022 A kanalında',
  "U2B'nin": 'MCP6022 B kanalının',
})

const notation = /https?:\/\/\S+|`[^`]*`|\([^()]*\)|(?<!\w)(?:IR LED|[Oo]p-amp|CRC-16|E-B-C|C-B-E|F-GND@4\.5|\+3V3|\+5V|[A-Z]\w*)(?:['’]\p{L}+)?(?!\w)/gu
export function documentNames(markdown) {
  return markdown
    .replace(/([Ee]rkek-erkek) jumper kablo/g, '$1 Dupont jumper kablo')
    .replace(/\*\* jumper kablo/g, '** erkek-erkek Dupont jumper kablo')
    .replaceAll("jumper'ı", 'erkek-erkek Dupont jumper kablosu')
    .replaceAll('kırmızı jumper)', 'kırmızı erkek-erkek Dupont jumper kablo)')
    .replaceAll('DC kısmını ve 100 Hz titreşimi kaldırır', 'sabit kısmını kaldırır ve 100 Hz titreşimi yaklaşık %28 düzeyine indirir')
    .replaceAll('TX + RX', 'verici ve alıcı')
    .replaceAll('TIA çıkışı ve HPF çıkışı', 'transimpedans yükselteci ve yüksek geçiren filtre çıkışları')
    .replaceAll('çift op-amp', 'çift işlemsel yükselteç')
    .replaceAll("yeşil LD3 LED'i", 'yeşil kullanıcı göstergesi (LD3)')
    .replaceAll('LD3 göstergesi', 'kullanıcı göstergesi (LD3)')
    .replaceAll('sanal COM portu', 'sanal seri bağlantı noktası')
    .replaceAll('COM portu', 'seri bağlantı noktası')
    .replaceAll('3D simülasyon', 'üç boyutlu simülasyon')
    .replaceAll('NUCLEO-L011K4\'ü tak', partNames.U1 + 'nı tak')
    .replaceAll('VIN… D13 sırası', 'Besleme sırası (VIN… D13)')
    .replaceAll('D1/TX… D12 sırası', 'sayısal sıra (D1/TX… D12)')
    .replaceAll('GND ray', 'toprak ray').replaceAll('GND hatt', 'toprak hatt')
    .replaceAll('TIA, op-amp ', 'MCP6022 B kanalı, ')
    .replaceAll('op-amptan', 'işlemsel yükselteçten').replaceAll('op-amp ', 'işlemsel yükselteç ')
    .replace(/kazanç katı (R[12])/g, (_, ref) => terms[ref])
    .replaceAll('E → 28b, B → 29b, C → 30b', 'Emetör → 28b, taban → 29b, kolektör → 30b')
    .replaceAll('D12 (PB4)', channels.pb4)
    .replaceAll('A0 (PA0) bacağını', 'PA0 bacağını (Arduino A0, CN4-12)')
    .replaceAll('A0 (PA0)', headerPin('A0', 'PA0', 'CN4-12'))
    .replaceAll('1 OUTA, 2 INA−, 3 INA+, 4 VSS, 5 INB+, 6 INB−, 7 OUTB, 8 VDD’dir',
      legs.dip8.map((name, i) => (i + 1) + '. bacak ' + name).join(', '))
    .replace(/CH([1-4])(?:['’](yi|i|ü))?/g, (_, i, suffix) => i + (suffix ? '. kanalı' : '. kanal'))
    .replace(notation, (key) => {
      if (key.startsWith('(') && key.includes('IR LED')) return key.replace('IR LED', 'kızılötesi LED')
      return terms[key.replace('’', "'")] ?? key
    })
}

export const signalChain = [
  'Bilgisayar terminali', 'Asenkron seri bağlantı (115200 baud)', 'Verici geliştirme kartı (STM32)',
  channels.pb4, partNames.Q1, partNames.irLed + ' (940 nm)', 'Işık yolu (en az 15 cm)',
  partNames.bpw34, terms.TIA, terms.HPF, 'Kazanç katı (×6)',
  'Analog-dijital çevirici (saniyede 160 bin örnek)', 'Alıcı geliştirme kartı (STM32)',
  'Asenkron seri bağlantı', 'Bilgisayar terminali',
]
