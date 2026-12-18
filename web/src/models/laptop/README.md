# Dizüstü bilgisayar

`web/src/models/laptop/index.js` tarayıcıda çalışır. Model herhangi bir ışık, sahne, zamanlayıcı veya çizim döngüsü oluşturmaz. Görüntü ve yazı zamanlaması filmin verdiği durumdan gelir. Tüm çizimler yerel Canvas 2D ve Three.js ile üretilir. Ekranlar birer simülasyondur. USB'ye veya seri porta erişmezler.

## Yerleşim ve kablo

```js
import { createLaptop, messageLines } from './models/laptop/index.js'

const tx = createLaptop({ side: 'tx', seed: 21 })
const rx = createLaptop({ side: 'rx', seed: 86 })
scene.add(tx.group, rx.group)
tx.group.position.set(-173, -8.5, 66)
rx.group.position.set(173, -8.5, 66)
tx.setLid(110)
tx.update()
rx.update()
const { position, direction } = tx.ports.usbA1
const approach = position.clone().addScaledVector(direction, 30)
```

* Birim mm. Kapalı boyutlar 313 × 221 × 17,1. Orijin lastik ayakların değdiği düzlemin merkezinde. Masa için y = −10,55, mat için y = −8,5. Ön kenar +Z. Menteşe ekseni (0, 12,65, −105) üzerinden X yönünde geçer.
* `setLid(angleDeg)` açıklığı 0–180° arasında tutar. 0° kapalı, 90° dik, varsayılan 110°. Panel 301,6 × 188,5 mm. Kadraj için `group.getObjectByName('LCD').getWorldPosition(target)` kullanılabilir.
* `update()` üst gruplar dahil dünya matrislerini yeniler. Yerleşim veya dönüş değişince tekrar çağır. `group.updateMatrixWorld(true)` de üst grubun matrisi güncelse yeterli. Portun `position` ve `direction` alanları her okumada yeni birer dünya koordinatlı `THREE.Vector3` verir. Fiş, `approach` noktasından port ağzına doğru, dış yönün tersine girer.

| Port | Yerel merkez (x, y, z) | Dış yön |
| --- | --- | --- |
| usbC | (−156.5, 7.55, −82) | −X |
| usbA1 | (−156.5, 7.55, −57) | −X |
| usbA2 | (−156.5, 7.55, −30) | −X |
| usbAR | (+156.5, 7.55, −74) | +X |
| jack | (+156.5, 7.55, −50) | +X |
| sd | (+156.5, 7.55, −21) | +X |

## Ekran ve zaman

`screen.setState(state)` tüm durumu değiştirir. Aynı içerikle çağrıldığında tekrar çizim veya GPU yüklemesi yapmaz ve `false` döner. Çizim yaparsa `true` döner. `screen.state` güncel durumun bağımsız kopyasıdır. Örneğin saati değiştirmek için `tx.screen.setState({ ...tx.screen.state, clock: '14:35' })` kullanılır. Duruma yalnızca JSON değerleri verilir.

```js
const files = { downloads: true, drive: true, file: 'tx.bin' }
tx.screen.setState({ ...files, drag: 0.94 }) // rotayı otomatik hesaplar
tx.screen.setState({ ...files, drag: 1, pointer: { x: 1470, y: 773 } })
tx.screen.setState({ ...files, copy: 0.68 })
tx.screen.setState({ downloads: true, usb: 'disconnect' })
tx.screen.setState({ ...files, usb: 'reconnect' })
tx.screen.setState({ device: true, port: 'COM5' })

const message = 'Merhaba Li-Fi dunyasi'
function typingFrame(t) {
  const { shown, keyDown } = tx.typingAt(message, 2, 7, t)
  tx.setPressedKeys(keyDown ? [keyDown] : [])
  tx.screen.setState({ terminal: { input: shown, caret: Math.floor(t * 2) % 2 === 0 } })
}
function sentFrame() {
  tx.setPressedKeys(['Enter'])
  tx.screen.setState({ terminal: { lines: messageLines('tx', message) } })
}
function receivedFrame() {
  tx.setPressedKeys([])
  rx.screen.setState({ terminal: { lines: messageLines('rx', message), caret: true } })
}
```

| Alan | Değer ve işlev |
| --- | --- |
| power, phase | `'off'`, `'booting'` veya varsayılan `'desktop'`. Açılış göstergesi için phase 0–1 tur. |
| clock, date | Görev çubuğundaki sabit metinler. Varsayılan 14:32 ve 18.12.2026. |
| usb | `'connect'`, `'disconnect'`, `'reconnect'` bildirimleri. Pencereyi ayrıca drive ile açıp kapat. |
| downloads, drive | Bağımsız doğru/yanlış değerleri. İndirilenler ve NOD_L011K4 pencereleri. |
| file, drag, copy | Dosya varsayılanı side ile belirlenir. Sürükleme ve kopyalama 0–1. Alanı çıkarınca ilgili görünüm kapanır. |
| pointer | 1920 × 1200 ekranın sol üstünden piksel cinsinden `{x, y}`. Sürüklemede otomatik rotanın önüne geçer. |
| device, port | `device: true` Aygıt Yöneticisi'ni açar. Portun varsayılanı COM5. |
| terminal | `{port, lines: string[], input: string, caret: boolean, showBanner: boolean}`. Tüm alanlar isteğe bağlı. Açılış satırı ve imleç varsayılan olarak görünür. |

`banner.tx` ve `banner.rx` firmware açılış metinleridir. `messageLines(side, message)` 1–64 baytlık düz metnin UTF-8 uzunluğuna göre TX yankısını, çerçeve özetini veya RX doğrulamasını üretir. Özel komutlar ve ölçümler için UART çıktısını doğrudan `lines` içine koy.

`typingAt(text, t0, charsPerSecond, t)` saniye kullanır. İlk karakter t0 anında görünür. `shown` yazılan bölüm, `keyDown` o anda basılı karakter veya `null` olur. Nesne yöntemi fabrikanın sayısal seed değerini kullanır. Dışa aktarılan bağımsız işlevin isteğe bağlı beşinci parametresi seed'dir.

`setPressedKeys(list)` tuşları 1 mm indirir. Karakterleri Türkçe Q düzenine eşler, büyük harflerde Shift'i ekler. Özel tuşlar için `Enter`, `Space`, `Backspace`, `ArrowLeft`, `ShiftRight`, `F1` gibi tuş adlarını kullan. `[]` tüm tuşları bırakır.

## Kontrol ve maliyet

* [Önizleme](http://127.0.0.1:5180/preview/laptop.html) kamera menüsü, yörünge denetimi ve adım düğmeleri içerir. H denetimleri gizler. Örnek çekim adresi `?clean&view=rx&step=sent`.
* Sunucu çalışırken `web/` içinde `node src/models/laptop/review.mjs` Chrome ile 20 çekimi `design/shots/laptop/` altına yazar. Tek çekim için adı eklenebilir, örneğin `node src/models/laptop/review.mjs tx-drag`. Testler port dönüşünü, kapalı ölçüleri, tuş hareketini, tekrar çizimi, seri metni ve kaynakların sahneden ayrılmasını denetler.
* Bilgisayar başına 49.584 üçgen ve 109 mesh. Sabit parçalar malzeme bazında birleştirilir. Tuşlar ayrı hareket eder ve 4096 × 1664 yazı dokusunu paylaşır. Ekran 1920 × 1200 sRGB CanvasTexture ve fiziksel cam yansıması kullanır. Güncellenen her ekranın ham RGBA verisi yaklaşık 8,8 MiB. Duruma sürekli değişen zaman damgası eklemek gereksiz yükleme oluşturur.
* `dispose()` grubu sahneden ayırır, geometri, malzeme ve dokuları serbest bırakır. Filmin kablo nesnelerini ayrı bir grupta tut.

