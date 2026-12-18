import { boardParts, partNames } from '../../ui/names.js'
import * as THREE from 'three'
import { headers, pitch, row, leds, topParts, bottomParts } from './layout.js'
import { Batch, pcb, header, passives } from './geometry.js'
import { usb, qfp, switchIC, regulator, sot, crystal, power, led, reset, shunt, idd } from './packages.js'

function info(name, description) {
  return { name, title:name, description }
}

const boardInfo = info(partNames.U1,
  'Kartta 32 MHz hızında çalışan STM32L011K4T6 mikrodenetleyici bulunur. ' +
  'Programlayıcı (ST-LINK/V2-1) sanal seri bağlantı sağlar (gönderme PA2, alma PA15). ' +
  'Kullanıcı göstergesini PB3 bacağı sürer. Besleme ve toprak bacakları aşağıdaki tabloda gösterilmiştir.')

const partInfo = {
  USB: info(boardParts.USB, 'Kartın beslemesini ve ST-LINK bağlantısını sağlar. Bilgisayardan program yüklemek ve seri haberleşmek için kullanılır.'),
  U1: info(boardParts.U1, 'USB’den gelen 5 V beslemeyi anahtarlar ve akımı sınırlar.'),
  U2: info(boardParts.U2, '32 MHz Cortex-M0+ çekirdekli ana işlemcidir. Vericide PB4 bacağı üzerinden kızılötesi LED’i sürer, alıcıda PA0 bacağından analog-dijital çevirici örneklerini okur.'),
  U3: info(boardParts.U3, 'LD39050PU33R, 5 V beslemeyi mikrodenetleyici ve çevre birimleri için 3,3 V seviyesine düşürür.'),
  U5: info(boardParts.U5, 'STM32F103CBT6, programlama ve hata ayıklama işlemlerini yürütür. USB üzerinden sanal seri port sunar.'),
  B1: info(boardParts.B1, 'Basıldığında sıfırlama hattını (NRST) toprağa çeker. Bırakıldığında mikrodenetleyici programı baştan çalıştırır.'),
  LD1: info(boardParts.LD1, 'Kırmızı ve yeşil ışıkla ST-LINK bağlantı ve iletişim durumunu gösterir.'),
  LD2: info(boardParts.LD2, 'Kırmızı LED, karta güç verildiğinde yanar.'),
  LD3: info(boardParts.LD3, 'PB3 çıkışı (Arduino D13) yüksek seviyeye geldiğinde yeşil yanar.'),
  shunt: info(boardParts.shunt, 'Toprak ve sayısal çıkış bacaklarını (4 ve 5, GND ve D2) birleştirir. Bu projede sayısal çıkış (D2) kullanılmadığı için köprü takılı kalabilir.'),
  CN3: info(boardParts.CN3, 'USB yukarıdayken soldaki 15 uçlu sıradır. Verici, PB4 bacağı (Arduino D12) üzerinden transistörü kontrol eder. İki sayısal bacak (D7 ve D8) varsayılan yapılandırmada bağlı değildir.'),
  CN4: info(boardParts.CN4, 'USB yukarıdayken sağdaki 15 uçlu sıradır. PA0 bacağı (Arduino A0) alıcının analog girişidir. PA2 bacağı (Arduino A7) sanal seri port için ayrılmıştır.'),
  JP1: info(boardParts.JP1, 'Mikrodenetleyicinin besleme hattını tamamlar. Akım ölçümü için köprünün yerine ampermetre bağlanabilir.'),
}

/**
 * MB1180, in mm. Origin on the breadboard between pins CN3-1 and CN4-1.
 * Set shunt:false to start with the CN3 bridge lifted off.
 */
export function createNucleoL011K4(opts = {}) {
  const board = new THREE.Group()
  board.name = 'NUCLEO-L011K4'
  board.userData = {kind:'nucleo', ref:opts.ref, pins:[], leds:{}, info:{...boardInfo}}

  function place(name, x, z, y = 4.1, underside = false) {
    const group = new THREE.Group()
    group.name = name
    group.position.set(x,y,underside ? -z : z)
    if (underside) group.rotation.x = Math.PI
    if (partInfo[name]) group.userData.info = {...partInfo[name]}
    board.add(group)
    return group
  }

  pcb(board)
  for (const [connector,pins] of Object.entries(headers)) {
    const z = connector === 'CN3' ? row : -row
    header(place(connector,0,z,0))
    pins.forEach(([label,mcu],i) => {
      board.userData.pins.push({connector,pin:i+1,label,mcu,position:new THREE.Vector3(i*pitch,0,z)})
    })
  }

  usb(place('USB',-6.94,0))
  switchIC(place('U1',10,0))
  qfp(place('U2',23,0))
  regulator(place('U3',32.28,-3.4))
  reset(place('B1',40.12,0))
  const bridge = place('shunt',pitch*3.5,row,4.37)
  shunt(bridge)
  bridge.visible = opts.shunt !== false

  for (const [name,[x,z,color]] of Object.entries(leds)) {
    board.userData.leds[name] = led(place(name,x,z),name === 'LD1',color)
  }

  const top = new Batch(place('SMD',0,0))
  passives(top,topParts)
  sot(top,-1.83,3.4)
  sot(top,2.9,-1.43)
  crystal(top,32.18,1.04)
  top.end()

  qfp(place('U5',8.25,0,2.5,true),true)
  idd(place('JP1',39.69,0,2.5,true))
  const bottom = new Batch(place('ST-LINK/V2-1',0,0,2.5,true))
  passives(bottom,bottomParts)
  sot(bottom,-7.02,0,true)
  crystal(bottom,14.43,0,true)
  power(bottom)
  bottom.end()
  return board
}
