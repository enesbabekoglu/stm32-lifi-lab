# Li-Fi Prototipi – Gerçek Kurulum Rehberi (lehimsiz, 2 × 400 delikli breadboard)

Bu rehber 3D simülasyondaki yerleşimin birebir aynısıdır. Tüm bağlantılar **erkek-erkek jumper kablo** ile yapılır (verici 5, alıcı 12 adet). Kısa bağlantılarda kabloyu küçük bir kavisle yatır. Delik adları: **sütun numarası + sıra harfi** (ör. `30e`).
Breadboard'u numaralar soldan sağa (1 → 30) okunacak şekilde önüne koy: **a–e sıraları sana yakın (ön)**, f–j uzak (arka).

**Güç rayları (iki breadboard'da da aynı düzen):**
- **Ön ray bloğu** (a sırasının önü): iç hat (a'ya yakın) = **GND (−)**, dış hat = **+**.
- **Arka ray bloğu** (j sırasının arkası): iç hat (j'ye yakın) = **+**, dış hat = **GND (−)**.
- Breadboard'unda kırmızı/mavi çizgiler bu düzene uymuyorsa breadboard'u 180° çevir: bir yanda + dışta, öbür yanda + içte olmalı.
- Ray deliklerini "x = 4,5" gibi yazıyoruz: 4. ve 5. sütunun tam ortasındaki ray deliği demek.

> Her şeyi **USB kabloları takılı değilken** kur. Bitince multimetreyle kontrol et, sonra USB'yi tak.

---

## Ön hazırlık: parçaları tanı ve kontrol et
1. **Dirençler:** renk kodlarını malzeme listesindeki tablodan bul (simülatörde: Belgeler → Malzeme listesi). Emin değilsen multimetrenin Ω kademesiyle ölç.
2. **2N2222A bacak sırası:** multimetreyi diyot kademesine al.
   - Kırmızı probu bir bacağa koy, siyahı sırayla öbür iki bacağa değdir. İkisinde de ~0,6–0,7 V görüyorsan kırmızıdaki bacak **taban (B)**'dır.
   - Bu iki değerden birkaç mV yüksek olanın bacağı **emetör (E)**, diğeri **kollektör (C)**.
   - Yaygın TO-92 2N2222A'larda düz yüz sana bakarken, bacaklar aşağıdayken dizilim **E-B-C**'dir. Seninki C-B-E çıkarsa transistörü 180° çevirip tak.
3. **IR LED:** uzun bacak **anot (+)**, kısa bacak **katot (−)**. Gövdenin düz kenarı da katot tarafıdır.
4. **BPW34:** katot bacağının dibinde küçük bir çıkıntı ya da işaret vardır.
   - Multimetre diyot kademesinde kırmızı prob anotta, siyah prob katottayken ~0,4–0,6 V okursun (oda ışığı değeri biraz oynatabilir).
5. **MCP6022 / MCP6002:** üstündeki çentik ya da nokta **1 numaralı bacağı** gösterir.
6. **Elektrolitik kondansatör:** gövdedeki gri şerit ve kısa bacak **eksi (−)** taraftır.

---

## VERİCİ (TX) breadboard'u

| Adım | Ne yapılacak | Delikler |
|---|---|---|
| 1 | NUCLEO-L011K4'ü tak. USB ucu **solda**, breadboard'un dışına taşsın. Kartın sol sıra pinleri (D1/TX… D12) **d** sırasına, sağ sıra pinleri (VIN… D13) **h** sırasına girer. | pinler 1d…15d ve 1h…15h |
| 2 | **Kırmızı** jumper kablo: +5V pinini arka + raya bağla | 4j → arka iç (+) ray, x = 4,5 |
| 3 | **Siyah** jumper kablo: GND'yi arka GND rayına bağla | 2j → arka dış (−) ray, x = 1,5 |
| 4 | **Siyah** jumper kablo: GND'yi ön GND rayına bağla | 4b → ön iç (−) ray, x = 4,5 |
| 5 | 2N2222A'yı tak. Düz yüzü **sana baksın**. | E → 28b, B → 29b, C → 30b |
| 6 | **Siyah** jumper kablo: emetörü GND'ye bağla | 28a → ön iç (−) ray, x = 27,5 |
| 7 | 10 kΩ direnç (kahve-siyah-turuncu): taban pull-down'u | 29a → ön iç (−) ray, x = 29,5 |
| 8 | 470 Ω direnç (sarı-mor-kahve): taban direnci, yatık | 25d ↔ 29d |
| 9 | **Sarı** jumper kablo: veri sinyali, D12 (PB4) → taban direnci | 15a → 25a |
| 10 | IR LED: bacaklarını 90° bük, kubbe breadboard'un **sağ ucundan dışarı**, alıcıya baksın. Bacakları orta kanalın iki yanına gelecek şekilde biraz aç. | **kısa (katot) → 30e**, **uzun (anot) → 30f** |
| 11 | 47 Ω direnç (sarı-mor-siyah): LED akım sınırlama | 30i → arka iç (+) ray, x = 29,5 |
| 12 | 100 µF elektrolitik: **+ bacak arka + raya**, − bacak arka GND rayına | x = 25,5 (iki ray hattı) |
| 13 | 100 nF ("104", hardal sarısı) seramik: arka + ile arka GND arasına | x = 27,5 |

**TX kontrolü (USB takılı değilken, multimetre Ω/bip modu):**
- 4h ile arka + ray arası kısa devre (bip).
- 2h ile arka GND rayı arası, 4d ile ön GND rayı arası bip.
- Arka + ray ile arka GND rayı arasında **bip olmamalı**: kısa devre yok demektir.

---

## ALICI (RX) breadboard'u

| Adım | Ne yapılacak | Delikler |
|---|---|---|
| 1 | NUCLEO-L011K4'ü tak. Bu sefer USB ucu **sağda**, breadboard'un dışına taşsın. VIN… D13 sırası **d**'ye (ön), D1/TX… D12 sırası **h**'ye (arka) girer. | pinler 16d…30d ve 16h…30h |
| 2 | **Kırmızı** jumper kablo: +3V3 pinini ön + raya bağla | 17a → ön dış (+) ray, x = 17,5 |
| 3 | **Siyah** jumper kablo: GND'yi ön GND rayına bağla | 29a → ön iç (−) ray, x = 29,5 |
| 4 | **Siyah** jumper kablo: arka GND rayını Nucleo GND'sine bağla | 27j → arka dış (−) ray, x = 27,5 |
| 5 | **Kırmızı** jumper kablo: ön + rayı arka + raya bağla (iki yandaki + rayları birleşir) | ön dış (+) x = 11,5 → arka iç (+) x = 11,5 |
| 6 | MCP6022'yi orta kanalın üstüne tak. **Çentik/nokta sola** (1. sütuna doğru) baksın. 1. bacak 5e'de. | 5e, 6e, 7e, 8e / 8f, 7f, 6f, 5f |
| 7 | **Kırmızı** jumper kablo: op-amp besleme ucu (VDD, 8. bacak) → + | 5j → arka iç (+) ray, x = 5,5 |
| 8 | **Siyah** jumper kablo: op-amp toprak ucu (VSS, 4. bacak) → toprak (GND) | 8a → ön iç (−) ray, x = 8,5 |
| 9 | 100 nF ("104", hardal sarısı): op-amp besleme dekuplaj kondansatörü | arka + ile arka GND arası, x = 4,5 |
| 10 | BPW34: dik dursun, **pencere sola** (vericiye) baksın. Bacakları orta kanalın iki yanına açılsın. | **anot → 2e**, **katot (işaretli) → 2f** |
| 11 | **Siyah** jumper kablo: BPW34 anodu → GND | 2a → ön iç (−) ray, x = 2,5 |
| 12 | **Sarı** jumper kablo: BPW34 katodu → transimpedans yükselteci girişi (TIA, op-amp 6. bacak) | 2g → 7g |
| 13 | 22 kΩ (kırmızı-kırmızı-turuncu), dik: geri besleme direnci (R_F) | 6h ↔ 7h |
| 14 | 47 pF seramik (üzerinde "470" yazan sarı disk): geri besleme kondansatörü (C_F) | 6i ↔ 7i |
| 15 | 10 kΩ, dik: orta nokta bölücü alt direnci (R_D2) | 8h ↔ 9h |
| 16 | 10 µF elektrolitik: **+ → 8i**, − → 9i | 8i, 9i |
| 17 | 10 kΩ: orta nokta bölücü üst direnci (R_D1) | 8j → arka iç (+) ray, x = 8,5 |
| 18 | **Siyah** jumper kablo: 9. sütunun arka yarısını GND yap | 9j → arka dış (−) ray, x = 9,5 |
| 19 | **Beyaz** jumper kablo: 1,65 V orta noktayı ön tarafa taşı | 8g → 11e |
| 20 | 100 nF ("104", hardal sarısı): orta nokta tamponu | 11a → ön iç (−) ray, x = 11,5 |
| 21 | **Turuncu** jumper kablo: transimpedans yükselteci çıkışını (TIA, op-amp 7. bacak) ön tarafa taşı. Op-amp'ın üstünden kavis yapsın. | 6j → 9e |
| 22 | 100 nF ("104", hardal sarısı), bacak aralığı 2 delik: yüksek geçiren filtre kondansatörü (HPF) | 7c ↔ 9c |
| 23 | 4,7 kΩ (sarı-mor-kırmızı), yatık: yüksek geçiren filtre direnci (HPF) | 7b ↔ 11b |
| 24 | 10 kΩ, yatık: kazanç katı R1 | 6d ↔ 11d |
| 25 | 100 kΩ (kahve-siyah-sarı), dik: kazanç katı R2 | 5a ↔ 6a |
| 26 | İkinci 100 kΩ (kahve-siyah-sarı), dik: R3. Birinciyle aynı iki sıraya girer, yani **paralel** bağlanır. İkisi birlikte 50 kΩ eder (47 kΩ yerine). | 5c ↔ 6c |
| 27 | 1 kΩ (kahve-siyah-kırmızı), dik: analog-dijital çevirici giriş süzgeci direnci (ADC) | 4b ↔ 5b |
| 28 | 1 nF ("102", kiremit turuncusu disk): analog-dijital çevirici giriş süzgeci kondansatörü | 4a → ön iç (−) ray, x = 3,5 |
| 29 | **Yeşil** jumper kablo: analog-dijital çevirici girişi → Nucleo **A0 (PA0)** | 4c → 19a |
| 30 | BPW34'ün önüne 2–3 cm siyah pipet ya da bant tüpü geçir, vericiye doğru baksın. | – |

Yatık dirençlerin gövdesinin altında kalan deliklere (8b–10b ve 7d–10d) başka bir şey takma.

**RX kontrolü (USB takılı değilken):**
- 17d ile ön + ray, ön + ray ile arka + ray (5. adımdaki kırmızı jumper) arası bip.
- Ön GND rayı, arka GND rayı ve 9f–9j arası bip.
- **+ ile GND arasında bip olmamalı.**
- 8f (op-amp 5. bacak) ile 11e arası bip: orta nokta iki tarafa da ulaşıyor demektir.

---

## Yerleşim ve hizalama
1. İki breadboard'u masaya yan yana koy: **verici solda, alıcı sağda**. Ön kenarları aynı hizada olsun.
2. IR LED'in kubbesi ile BPW34'ün penceresi aynı yükseklikte ve aynı eksende karşı karşıya baksın. Aralarında **en az 15 cm** olsun.
3. Hizalamayı telefon kamerasıyla yap: IR LED gönderim yaparken kamerada mor/beyaz yanar.

## Yazılımı yükleme

### Kartları bilgisayarlara bağla <!-- upload-connect -->

Kartları **verici** ve **alıcı** diye etiketle. Windows kullanıyorsan ilk bağlantıdan önce [ST-LINK USB sürücüsünü](https://www.st.com/en/development-tools/stsw-link009.html) kur.

Her NUCLEO-L011K4 kartını kendi bilgisayarına **mikro USB veri kablosuyla** bağla. Karttaki yuva CN1, kablonun kart ucu Micro-B'dir. Yalnız şarj kablosuyla bilgisayar kartı tanıyamaz.

Bilgisayar kartı tanıyınca kırmızı güç göstergesi **LD2** yanar. Kart üzerindeki programlayıcı (ST-LINK/V2-1) bir sanal seri bağlantı noktası ve bir USB sürücüsü sunar. Dosya Gezgini veya Finder'da yeni beliren sürücüyü bul. Adı `NOD_L011K4` ya da `NODE_L011K4` olabilir.

### Vericiye tx.bin yükle <!-- upload-tx -->

Verici bilgisayarında **Belgeler → Kaynak kod → tx.bin indir** düğmesini kullan. Proje klasörün varsa aynı dosya `firmware/bin/tx.bin` yolundadır.

İndirilen `tx.bin` dosyasını **verici kartın** USB sürücüsüne sürükleyip bırak. Bu işlem mikrodenetleyicinin önceki programının üzerine yazar.

Haberleşme göstergesi **LD1 (COM)** programlama sırasında kırmızı ve yeşil yanıp söner. Kabloyu çıkarma. Başarılı iletişimin sonunda LD1 yeşil yanar. Sanal sürücü kısa süreliğine kaybolup yeniden görünebilir. Kart sıfırlanır ve yeni programı çalıştırır.

### Alıcıya rx.bin yükle <!-- upload-rx -->

Alıcı bilgisayarında **Belgeler → Kaynak kod → rx.bin indir** düğmesini kullan veya `firmware/bin/rx.bin` dosyasını bul. Yalnızca `rx.bin` dosyasını **alıcı kartın** USB sürücüsüne sürükle.

LD1'in kırmızı ve yeşil yanıp sönmesi bitene kadar bekle. Sürücü yenilendiğinde `.bin` dosyasının listeden kaybolması normaldir. Dosya içeriği mikrodenetleyicinin program belleğine yazılır. Yüklemeyi birazdan açılış satırından doğrulayacaksın.

### İki seri terminal aç <!-- upload-terminal -->

Her bilgisayarda kendi kartının seri bağlantısını aç. Bir bağlantıyı aynı anda tek program kullansın.

- **Windows** için Aygıt Yöneticisi → Bağlantı Noktaları altında `STMicroelectronics STLink Virtual COM Port (COMx)` satırını bul. Tera Term veya PuTTY'de **Serial** seçip orada yazan numarayı gir (örneğin `COM4`).
- **macOS** için `ls /dev/*usbmodem*` ile kartı bul. Seri terminalde `/dev/cu.usbmodem…` veya `/dev/tty.usbmodem…` yolunu tam adıyla seç.
- **STM32CubeIDE** içinde seri terminal için sürümüne göre **Console → Open Console → Command Shell Console → Serial Port** yolunu kullanabilirsin.

İki uçta da **115200 baud, 8 veri biti, eşlik yok, 1 dur biti (8N1)** seç. Akış denetimini ve yerel yankıyı kapat. Enter tuşu için `CR`, `LF` veya `CRLF` seçebilirsin.

### Açılış satırlarını doğrula <!-- upload-boot -->

Terminalleri açmadan önce yazılan ilk satırı kaçırmış olabilirsin. Her kartın **B1** sıfırlama düğmesine bir kez bas. Hazır 10 kbit/s yazılımlarının çıktıları aşağıdaki gibidir.

**Verici**

`[TX] Li-Fi PB4/D12, 10 kbit/s. Metin + Enter veya /yardim`

**Alıcı**

`[RX] Li-Fi PA0/A0, 160 kS/s, 10 kbit/s. Istatistik icin s`

Satırlar yer değiştirmişse kartlara yanlış dosya yüklenmiştir. Her kartı kendi dosyasıyla yeniden programla.

### İlk mesajı gönder <!-- upload-test -->

Kızılötesi vericiyi fotodiyoda doğrult. İlk denemede arayı 15 cm tut. Verici terminaline `Merhaba Li-Fi` yaz ve **Enter** tuşuna bas. Alıcıda şu satırı görmelisin.

`[RX] (13 bayt, CRC OK) Merhaba Li-Fi`

`CRC OK` döngüsel artıklık denetiminin geçtiğini gösterir. Her geçerli çerçevede alıcının **yeşil kullanıcı göstergesi (LD3)** yaklaşık 5 ms yanar. Bu kısa parlamayı görmek için vericide `/tekrar` yazıp Enter'a bas. Son çerçeve 100 ms aralıklarla gider. Aynı komut tekrarı durdurur.

Vericide `/test` hazır örneği gönderir. Alıcıda **s** tuşuna basarak genliği ve hata sayısını oku. Kendi mesajın için en az 10 karakter kullan ve 64 baytı aşma.

### Yükleme sorunlarını gider <!-- upload-help -->

- **LD2 yanmıyor veya seri bağlantı yoksa** veri taşıdığı bilinen bir kablo ve başka bir USB girişi dene. Windows'ta ST-LINK sürücüsünü kontrol et.
- **Sadece disk eksikse** ST-LINK'in depolama arayüzü kapalı olabilir. [STLinkUpgrade](https://www.st.com/en/development-tools/stsw-link007.html) ile programlayıcının yazılımını güncelle ve depolama seçeneğini kontrol et. Sonraki adımda anlatılan STM32CubeProgrammer da kullanılabilir.
- **LD1 turuncuysa veya sürücüde `FAIL.TXT` oluştuysa** hata metnini oku. Doğru kartı seçtiğini kontrol et, ilgili `.bin` dosyasını yeniden indirip tek başına kopyala.
- **Terminal boşsa** doğru seri bağlantıyı ve 115200 baud ayarını doğrula, ardından B1'e bas. Açılış satırları doğruysa ancak mesaj gelmiyorsa hizalamayı, ışık siperini ve ortam ışığını kontrol et.

### Diğer yükleme ve derleme yolları <!-- upload-tools -->

**STM32CubeProgrammer** ile doğrudan yüklemek için kartı seçip ST-LINK üzerinden seri hata ayıklama bağlantısını (SWD) aç. **Connect → Erasing & Programming** bölümünde doğru `.bin` dosyasını seç. Başlangıç adresini `0x08000000` yap. Doğrulamayı ve programlama sonrası çalıştırmayı seçip **Start Programming** düğmesine bas.

**Kaynak koddan derlemek** için GNU Make ve Arm GNU Toolchain kur. `firmware/` içinde `make` çalıştır. İki hazır dosya `bin/` altında oluşur. STM32CubeIDE'de **Makefile Project with Existing Code** ile aynı klasörü açıp `all` hedefini derleyebilirsin. Hata ayıklama için ilgili `build/tx.elf` veya `build/rx.elf` dosyasını kullan. Ayrıntılar `firmware/README.md` dosyasındadır.

ST'nin [kart kılavuzu (UM1956, bölüm 7)](https://www.st.com/resource/en/user_manual/um1956-stm32-nucleo32-boards-mb1180-stmicroelectronics.pdf), [sürükle bırak notları (RN0093)](https://www.st.com/resource/en/release_note/dm00107009-firmware-upgrade-for-stlink-stlinkv2-stlinkv21-and-stlinkv3-boards-stmicroelectronics.pdf) ve [programlama kılavuzu (UM2237)](https://www.st.com/resource/en/user_manual/dm00403500.pdf) donanım ve yükleme ayrıntılarını açıklar.

## Osiloskop ölçümleri (rapor için)
| Kanal | Ölçüm noktası | Beklenen |
|---|---|---|
| CH1 | TX: 15a (D12/PB4) | 0 / 3,3 V Manchester, en kısa darbe 50 µs |
| CH2 | RX: 6j ya da 6f (transimpedans yükselteci çıkışı, OUTB) | 1,65 V + ortam ışığı DC'si + ~0,1–0,3 V kare dalga |
| CH3 | RX: 7c ya da 7e (yüksek geçiren filtre çıkışı) | DC'si kaldırılmış, 1,65 V etrafında ortalanmış aynı dalga |
| CH4 | RX: 4c (analog-dijital çevirici girişi) | ~6 kat büyümüş sinyal (15 cm'de ~1,3 V p-p) |
- Osiloskobun toprak klipsini GND rayına bağla, `/tekrar` modunu aç, CH1'in yükselen kenarından tetikle.
- Raporda istenen karşılaştırma: CH2 ile CH3'ü üst üste göster. HPF ortam ışığının DC kısmını ve 100 Hz titreşimi kaldırır.

## Sorun giderme
| Belirti | Olası neden / çözüm |
|---|---|
| Telefon kamerasında LED hiç yanmıyor | LED ters takılmış (uzun bacak 30f'de olmalı), transistörün bacak sırası yanlış, 15a–25a jumper'ı yok ya da TX yazılımı yüklenmemiş |
| RX'te `s` tuşu sinyal yok diyor | Hizalama, BPW34 ters takılmış, 4c–19a jumper'ı eksik, op-amp ters takılmış (çentik solda olmalı) |
| RX'te CRC hataları | Mesafe çok fazla ya da ortam ışığı çok güçlü: siyah tüpü tak, cam kenarından uzaklaş, mesafeyi kısalt |
| Terminalde hiçbir şey yok | Yanlış COM portu, baud 115200 değil ya da kablo sadece şarj kablosu |
| TIA çıkışı sürekli ~3,3 V'ta | Ortam ışığı op-amp'ı doyuruyor: güneş ışığından uzak dur, tüpü uzat |
