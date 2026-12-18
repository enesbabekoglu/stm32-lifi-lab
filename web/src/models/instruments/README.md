# Li-Fi laboratuvarı ölçü aletleri

Tarayıcıda çalışan iki Three.js fabrikası. Bağımsız önizlemeyi [Vite üzerinden açın](http://127.0.0.1:5180/preview/instruments.html). Örnek sahne ve 10 kbit/s Manchester veri üreticisi [instruments.js](../../../preview/instruments.js) içinde.

## Yerleşim

```js
import { createMultimeter, createOscilloscope } from './models/instruments/index.js'

const meter = createMultimeter()
const scope = createOscilloscope()
scene.add(meter.group, meter.probes, scope.group, scope.probes)

scope.group.position.set(0, -10.55, -153)
meter.group.rotation.x = -Math.PI / 2
meter.group.position.set(-219, -8.5 + 13.43, 149)
meter.setDial('DCV20')
meter.setReading({ text: '3.30' })
meter.setTip('red', [-94, 3.27, 87], [-0.13, -0.39, -0.96])
meter.setTip('black', [-60, 3.27, 87], [-0.32, -0.39, -0.91])

scope.setProbe(1, {
  tip: [53, 3.5, 157],
  tipDirection: [0.73, -0.32, 0.59],
  ground: [27, 3.5, 178],
})
scope.setProbe(2, {
  tip: [177, 3.5, 157],
  tipDirection: [-0.73, -0.32, 0.59],
  ground: [203, 3.5, 178],
})
meter.update()
scope.update()
```

Bir sahne birimi 1 mm. Başlangıçta iki cihazın da ön yüzü +Z yönüne bakar. Yerel orijin gövdenin alt yüzünün ortasındadır. Osiloskopta bu düzlem ayakların altından geçer. Multimetreyi yatırınca yerel +Y masanın arkasına, −Z masaya bakar. Örnekteki son Z değeri alt kısa kenarın konumudur.

| Yerel ölçü veya merkez | DT-830D | DSO |
|---|---|---|
| Gövde, en × boy × derinlik | 70 × 126 × yaklaşık 25 mm | 318 × 150 × 110 mm |
| Ekran merkezi | (0, 109.1, 12.29) | (−69, 80, 52.8) |
| Bağlantılar | x = 24.435, y = 37.235 / 24.95 / 12.935, z = 12.18 | x = 48 / 81 / 115, y = 31, z = 55.2 |
| Taşan parçalar | Kadran z ≈ 21, fişler z ≈ 27, arka pedler z ≈ −13.1 | Kulp y ≈ 192, ön düğmeler z ≈ 71, takılı prob fişleri z ≈ 132 |
| Üçgen / görünen mesh, kablolar dahil | 54.344 / 31 | 114.936 / 157 |

- `group` bir üst nesneyle birlikte hareket edebilir. `probes` dünya koordinatlarında çalışır. Bunu dönüşümsüz sahne köküne ekleyin ve cihazla birlikte döndürmeyin.
- Uç ve şase konumları dünya koordinatıdır. Nokta ve yön için `THREE.Vector3`, `{x,y,z}` veya üç elemanlı dizi verilebilir. Yön **saptan uca** doğrudur ve içeride normalize edilir. Eğimli bir prob için negatif Y kullanın. Dikey pimi kancanın ağzına almak için yatay bileşen de verin. Örneğin kart üzerindeki yerel noktayı `board.localToWorld(localPin.clone())` ile dönüştürün.
- `setTip` ve `setProbe` konumu ve kabloyu hemen günceller. Cihaz ya da üst nesnesi hareket ettiğinde, çizimden önce `update()` çağırın. Değişmeyen pozlarda kablo tamponları yeniden yazılmaz. Harici animasyon saati dışında zaman kaynağı yoktur. Gölge haritasını hareketten sonra yenileyin.
- `dispose()` ilgili gövdeyi ve prob grubunu sahneden çıkarıp bunların geometri, malzeme ve dokularını serbest bırakır.

## Multimetre

- `dials` içindeki her öğe `{key, angle}` biçimindedir. Açı yerel Z etrafında radyandır. `setDial(key)` anahtarı ilgili konuma getirir. `OFF` ayrıca ekranı temizler. Ara kareler için `group.getObjectByName('Kademe').rotation.z` kullanılabilir.
- Anahtarlar `OFF`, `ACV750`, `ACV200`, `DCA200u`, `DCA2000u`, `DCA20m`, `DCA200m`, `DCA10A`, `hFE`, `square`, `diode`, `OHM200`, `OHM2000`, `OHM20k`, `OHM200k`, `OHM2000k`, `DCV200m`, `DCV2000m`, `DCV20`, `DCV200`, `DCV1000`.
- `setReading({text, hv, battery, buzzer})` 3½ basamaklı LCD'yi değiştirir. Örnekler `'-1.999'`, `'.000'`, `'10.02'`. `'1'`, `'OL'` veya 1999 sayım sınırını aşan değer soldaki taşma işaretini yakar. Tek volt için `'1.00'` verin. Boş dize ekranı siler. Üç simge bağımsızdır. Ses üretilmez.
- `setTip(color, point, direction)` için renk `'red'` veya `'black'`. `handles[color]` çelik uçtaki nesnedir. `stand.rotation.x` arka desteğin yerel menteşesidir. Negatif açı desteği açar.

## Osiloskop

```js
// tx ve rx, prob ucundaki voltajları içeren Float32Array kayıtlarıdır.
scope.setScreen({
  run: true, timePerDiv: 50e-6, sampleRate: 10e6,
  trigger: { source: 'CH1', level: 1.65, time: 500e-6 },
  channels: [
    { on: true, data: tx, dt: 1e-7, voltsPerDiv: 1, offset: 0.46,
      coupling: 'DC', probe: 10, color: '#ffe436' },
    { on: true, data: rx, dt: 1e-7, voltsPerDiv: 0.5, offset: -0.36,
      coupling: 'AC', probe: 10, color: '#36e6ff' },
  ],
  measurements: ['Vpp', 'Vavg', 'Freq', 'Period', 'Duty'],
})
scope.pressButton('measure', 1)
scope.pressButton('measure', 0)
scope.setKnob('time', Math.PI / 4)
```

- Her `setScreen` tam bir ekran karesini çizer. Süreler saniye, örnekleme hızı Sa/s, seviyeler volt cinsindendir. `dt` yoksa `1 / sampleRate` kullanılır. `trigger.time` kaydın başından itibaren ortadaki zaman işaretinin konumudur. Verilmezse referans kanalın kayıt ortası alınır. `source` olarak `'CH1'`, `'CH2'`, 1 veya 2 kabul edilir.
- İz konumu merkezden yukarı doğru `(örnek + offset) / voltsPerDiv` bölmedir. Kuplajı ve prob ölçeğini uygulamış veriyi gönderin. `probe` etiketi ayrıca fiziksel 1X/10X sürgüsünü hareket ettirir. `run: false` durdurma göstergesini ve kırmızı ışığı yakar. Kaydı sabit tutmak için aynı veriyi koruyun.
- Boş `measurements` paneli gizler. En çok altı sütun çizilir. Otomatik ölçümler tüm kayıttan hesaplanır. Frekans ve periyot orta seviye yükselen geçişlerinin ortalamasıdır. Manchester verisinde bu değer bit hızından farklı olabilir. Dış ölçümler için `{label: 'Vpp', values: ['3.30V', '1.25V']}` verilebilir.
- `setProbe(ch, {tip, tipDirection, ground})` kanal numarası 1 veya 2 ile çağrılır. `handles[ch]` kanca merkezini, `clips[ch]` çene merkezini gösterir. Kılıfı geri çekmek için `sleeves[ch].position.z` değerini 0 ile 2 mm arasında canlandırın. `switches[ch]` sürgüdür.
- `buttons` ve `knobs` ad dizileridir. `pressButton(name, depth)` derinliği 0…1 arasında tutar. `setKnob(name, angle)` yerel Z açısını radyan olarak atar. Panel hareketi ile ölçüm verisini çağıran sahne eşler.
- Tuşlar `F0`…`F6`, `power`, `save`, `measure`, `acquire`, `utility`, `cursor`, `display`, `default`, `help`, `saveUSB`, `decode`, `auto`, `single`, `runStop`, `ch1`, `math`, `ch2`, `horizontal`, `trigger`, `force`, `external`, `source`.
- Düğmeler `multi`, `ch1Position`, `ch2Position`, `horizontalPosition`, `ch1Volts`, `ch2Volts`, `time`, `triggerLevel`.
- Kulp ve katlı ön ayaklar için `handle.rotation.x` ve `feet[i].rotation.x` menteşelerini kullanın. Ayağı açarken masa temasına göre gövdenin yüksekliğini ve eğimini de ayarlayın.

## Kablolar ve doğrulama

Şekil, fiş ve sap teğetleri arasındaki eğrinin uzunluğuna göre belirlenir. Nominal uzunluklar 0,88–0,91 m, 1,2 m ve 15 cm'dir. Yüzey sınırları uygulamanın 750 × 300 mm matına ve −10,55 mm masasına göredir. Kablo kendi cihazının gövde sınırlarını gözetir. Kablolar arası, diğer cihazlar ve devre parçaları için çarpışma çözümü yoktur. Uçları erişilebilir mesafede tutun. Fazla uzak hedeflerde kablo uzar. Ekranı yalnızca veri değiştiğinde güncellemek 1920 × 1152 dokunun tekrar yüklenmesini azaltır.

Önizleme sunucusu 5180 numaralı porttayken proje kökünde `node design/shots/instr/review.mjs` komutu Chrome çekimlerini ve hareket testlerini tekrarlar. Çekimler ile referans fotoğrafları Git tarafından yok sayılan yerel dizinlerdedir.

## Görsel ve teknik kaynaklar

- [DT-830D katalog sayfası](https://sngchina.com/Home%20Page/multimeter.pdf#page=25) ve [200 µA kademeli sürüm](https://sibasselectric.com/product/digital-multi-meter-dt830d/?attachment_id=5408&download_file=fpn07v0qjgup6). Siyah gövde ve kare dalga konumu BOM fotoğrafından alındı. Referans görseldeki 2000 µA ile istenen 200 µA birlikte yerleştirildi.
- [DSO2000 ürün fotoğrafları ve ölçüleri](https://www.hantek.net/products/oscilloscope/DSO2000), [ön panel ve ekran kılavuzu, s. 9–11](https://www.hantek.net/Products/SoftwareDL?id=45913) ve [PP-150 teknik föyü](https://www.hantek.net/uploadpic/hantek/files/20231121/PP-80%E3%80%81150%E3%80%81200Manual.pdf). Üretici adı ve logosu panelde kullanılmadı. Kalibrasyon çıkışının 2 V etiketi, ikinci iz ve prob halkasının camgöbeği rengi proje isteğine göre seçildi.
- Fotoğraflara göre çizilen mekanik ayrıntılar ve baskıların konumları yaklaşık ölçüdedir. Modeller çalışma sırasında dışarıdan dosya indirmez.
