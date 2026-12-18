# NUCLEO-L011K4 ile optik seri bağlantı

İki kartı ayrı USB kablolarıyla bilgisayara bağlayın. `bin/tx.bin` metni
kızılötesi LED ile gönderir. `bin/rx.bin` fotodiyot devresinin çıkışını
örnekler ve CRC doğrulamasından geçen metni ikinci terminale yazar.
Hazır dosyalar **10 kbit/s** içindir.

| Kart | Uç | Bağlantı |
|---|---|---|
| TX | PB4, D12, CN3-15 | 470 Ω üzerinden 2N2222A bazı. Yüksek seviye LED'i yakar. |
| RX | PA0, A0, CN4-12 | MCP6022 çıkışındaki 1 kΩ ve 1 nF birleşim noktası, ADC_IN0 |
| İkisi | PB3, D13, CN4-15 | Karttaki yeşil LD3. TX gönderirken yanar, RX geçerli çerçevede yanıp söner. |
| İkisi | PA2, PA15, AF4 | USART2 TX ve RX, kart içinden ST-LINK sanal seri portuna bağlı. A7'yi (PA2) boş bırakın. |

## Karta yükleme

**A. Hazır ikili dosyalar**  
Önce yalnız vericiyi bağlayın. `bin/tx.bin` dosyasını **NOD_L011K4** sürücüsüne
sürükleyin. ST-LINK ışığının hızlı yanıp sönmesi bitince kartı etiketleyin.
Alıcı kartta aynı işlemi `bin/rx.bin` ile yapın. İki sürücü aynı adı
taşıyabildiğinden yükleme sırasında kartları tek tek bağlamak karışıklığı önler.
Ardından iki kartı birlikte bağlayın.

**B. STM32CubeIDE ile mevcut Makefile projesi**  
File → New → Makefile Project with Existing Code seçeneğinde `firmware`
klasörünü ve MCU ARM GCC araç zincirini seçin. Derleme dizini Makefile'ın
bulunduğu klasör, hedef `all` olsun. Gerekirse IDE'nin derleme ortamında
`make` ve `arm-none-eabi-gcc` dizinlerini PATH'e ekleyin. Project → Build
Project sonrasında Run → Debug Configurations → STM32 C/C++ Application
altında iki yapılandırma oluşturun. C/C++ Application alanında ilgili
`build/tx.elf` veya `build/rx.elf` dosyasını, hedef olarak STM32L011K4T6
ve ST-LINK (SWD) seçin. Yüklenecek kartı USB'de tek bırakın veya doğru
ST-LINK seri numarasını seçin. Debug sonrasında Resume ile çalıştırın.

**C. Boş STM32CubeIDE projesi**  
Kart seçicisinden NUCLEO-L011K4, proje türünden Empty, dil olarak C seçin.
Her kart için ayrı projeye aşağıdakileri kopyalayın.

- `common/` içindeki başlıklar, `clock.c`, `uart.c`, `crc16.c`, karta uygun
  `manchester_tx.c` veya `manchester_rx.c` ve yalnız o kartın `main.c` dosyası
- `cmsis/core/`, `cmsis/device/` ve içindeki GCC başlangıç dosyası
- `ld/stm32l011k4.ld`

IDE'nin ürettiği ikinci başlangıç dosyasını, sistem dosyasını, örnek
`main.c` ve sistem çağrısı dosyalarını derleme dışında bırakın. Include
yollarına `common`, `cmsis/core`, `cmsis/device` ekleyin. `STM32L011xx`
tanımlayın. Cortex-M0+, Thumb, C11, `-Os -ffreestanding -ffunction-sections
-fdata-sections` kullanın. Linker Script alanında yukarıdaki betiği seçin.
Bağlayıcıya `-nostdlib -Wl,--gc-sections` verin ve Libraries bölümüne
`gcc` ekleyin (yazılımsal bölme için `-lgcc`). B yöntemindeki gibi yükleyin.

## İlk deneme

Her kartın **STMicroelectronics STLink Virtual COM Port** bağlantısını
ayrı terminalde açın. Windows'ta Aygıt Yöneticisi'ndeki COM numarasını,
macOS'ta `/dev/cu.usbmodem*`, Linux'ta `/dev/ttyACM*` aygıtını kartı
çıkarıp takarak belirleyin. **115200 baud, 8 veri biti, eşlik yok, 1 dur biti
(8N1), akış kontrolü yok, yerel yankı kapalı** kullanın. TX satır sonu
CR, LF veya CRLF olabilir. Terminali açtıktan sonra B1 ile sıfırlarsanız
açılış yazısını görürsünüz.

15 cm mesafede LED'i BPW34 penceresine doğrultun. TX'te `/test` yazıp Enter'a
basın. Ardından en az 10 karakterlik kendi metninizi deneyin. TX yazdığınızı
geri gösterir, Backspace ve Delete ile son bayt silinir. Boş satır atlanır.
64 bayttan uzun satır uyarıyla kesilir. Çok baytlı karakterler sınırı daha
çabuk doldurur. İlk denemede ASCII kullanın.

**TX örneği**

```text
[TX] Li-Fi PB4/D12, 10 kbit/s. Metin + Enter veya /yardim
/test
[TX] 27 karakter -> 36 bayt cerceve, 288 bit, 28.8 ms @ 10 kbit/s (Manchester, IEEE 802.3)
/tekrar
Tekrar acik (100 ms).
```

**RX örneği** (ölçüm değerleri temsilidir)

```text
[RX] Li-Fi PA0/A0, 160 kS/s, 10 kbit/s. Istatistik icin s
[RX] (27 bayt, CRC OK) STM32 Li-Fi test 0123456789
[RX] Genlik 1250 mV p-p, ortalama 1650 mV, OK 1, CRC hatasi 0
```

`/tekrar` son çerçeveyi 100 ms aralıkla gönderir, aynı komut durdurur.
`/hiz` bit hızını, `/yardim` komutları gösterir. RX'te **s** tuşu Enter
beklemeden ölçümleri verir. Genlik, devam eden bir saniyelik penceredeki
en büyük 32 örneklik tepe-tepe farkıdır. Ortalama son 32 örneğe aittir.
Dönüşüm 3,3 V referans varsayar. CRC sayacı yalnızca sonuna kadar alınan
hatalı çerçeveleri sayar. Eşzamanlama kurulamazsa iki sayaç da sabit kalabilir.

## Sorun giderme

- **Terminal boşsa** doğru COM portunu ve 115200 8N1 ayarını kontrol edin.
  Veri taşıyan USB kablosu kullanın. B1'e basın, A7'yi boş bırakın.
- **Sinyal yoksa** TX'te `/test` ve `/tekrar` çalıştırın. IR'ye duyarlı bir
  telefon kamerasıyla LED'i kontrol edin. Bazı kameralar IR'yi filtreler.
  Transistör bacaklarını, LED ve fotodiyot yönünü, PA0 bağlantısını denetleyin.
  RX'te `s` ile genliği izleyerek iki ucu hizalayın.
- **CRC hatasında** mesafeyi kısaltın, BPW34'ü doğrudan ışıktan koruyun.
  Aşırı yakınlıkta kırpılma varsa mesafeyi artırın. Işık yokken ortalama
  yaklaşık 1650 mV olmalı. Her iki yazılımın da aynı bit hızında olduğunu doğrulayın.

## Derleme ve doğrulama

`firmware/` içinde GNU Make, Arm GNU Toolchain ve test için sistemin
C derleyicisi (`cc`) gerekir. Makefile önce `.toolchain/bin/arm-none-eabi-gcc`,
sonra PATH üzerindeki Arm araçlarını arar. Bu kurulumda Apple Silicon için
[Arm GNU Toolchain 14.3.Rel1](https://developer.arm.com/-/media/Files/downloads/gnu/14.3.rel1/binrel/arm-gnu-toolchain-14.3.rel1-darwin-arm64-arm-none-eabi.tar.xz)
kullanıldı. Arşiv, üst dizini atılarak `.toolchain/` altına açılabilir.
Derleyici depoya dahil edilmez. [ST aygıt dosyaları v1.9.3](https://github.com/STMicroelectronics/cmsis-device-l0/tree/v1.9.3)
ve [Arm CMSIS Core 5.9.0](https://github.com/ARM-software/CMSIS_5/tree/5.9.0)
lisanslarıyla birlikte `cmsis/` altındadır.

```sh
make clean all test
```

`make` iki kart için de `build/` altında ELF, BIN, HEX ve bellek haritası
üretir, BIN dosyalarını `bin/` altına kopyalar. Bağlayıcı 16 KiB Flash ve
512 bayt yığın dahil 2 KiB RAM sınırlarını denetler.
İsteğe bağlı `make LIFI_BITRATE=20000` her iki BIN dosyasını da değiştirir.
10 kbit/s sürümüne dönmek için tekrar `make` çalıştırın.

### Zamanlama ve veri biçimi

- HSI16 ve PLL ×4 /2 ile 32 MHz elde edilir. TX'te TIM2 her 1600 saatte
  (50 µs) bir sonraki yarım biti PB4'e yazar. 0 biti yüksek-alçak, 1 biti
  alçak-yüksek gönderilir. Her baytın en yüksek biti önce çıkar.
- Dört `AA` baytını `2D D4`, bir uzunluk baytı, 1–64 veri baytı ve yüksek
  bayttan başlayarak CRC-16/CCITT-FALSE izler. CRC uzunluğu ve veriyi kapsar.
  Böylece 24 baytlık bir metin 33 bayt, 264 bit ve 26,4 ms eder.
- RX'te TIM2 her 200 saatte ADC'yi tetikler. DMA 64 örnekli halkayı doldururken
  işlemci 32 örneklik diğer yarıyı çözer. Zarf izleyici ışık seviyesine göre
  eşik belirler. 10 kbit/s'de yaklaşık 8 örnek yarım bit, 16 örnek bir bittir.
  Uzun aralık veya art arda iki kısa aralık bit ortasındaki kenarı gösterir.
  Yükselen kenar 1, düşen kenar 0 verir.

[RM0377](https://www.st.com/resource/en/reference_manual/rm0377-ultralowpower-stm32l0x1-advanced-armbased-32bit-mcus-stmicroelectronics.pdf)
çevre birimi ayarlarını, [UM1956](https://www.st.com/resource/en/user_manual/um1956-stm32-nucleo32-boards-mb1180-stmicroelectronics.pdf)
kart bağlantılarını açıklar.

### Bilgisayardaki kanal deneyi

`make test` iki hız için de aynı C kodlayıcısını ve çözücüsünü çalıştırır.
CRC kontrol değeri, bit sırası, bozuk CRC, kesilen paket sonrası yeniden
kilitlenme ve 64 baytlık paketler sınanır. Her hızda 3.712 rastgele çerçeve
için hata oranı (FER) tablolanır. Kanal modeli LED ve fotodiyot akımını,
22 kΩ/47 pF TIA'yı, 4,7 kΩ/100 nF yüksek geçiren filtreyi, 5,7 kat kazancı,
1 kΩ/1 nF çıkışı ve 12 bit ADC'yi içerir. Saat farkı ±%2'ye, 100 Hz ortam
titreşimi ADC'de 500 mV tepe-tepeye kadar çıkar. Beyaz gürültü 3 mV RMS'tir.

Kabul sınırı her hızda en az 80 mV tepe-tepe sinyal ve en çok 300 mV
tepe-tepe titreşim altında 2.400 çerçevede sıfır hatadır. Sabit tohumlu
deneyde 50 mV de geçti, 30 mV'de çerçeveler çözülemedi. Gerçek devrede
gürültü ve hizalama farklı olabileceğinden bu sonuçlar menzil garantisi vermez.

10 kbit/s deneyi `../web/public/testvectors/rx_vector_1.json` ve
`rx_vector_2.json` dosyalarını yeniler. İlkinde 1.250 mV tepe-tepe sinyal,
ikincisinde 80 mV sinyal ve 300 mV titreşim vardır. `samples` dizisi
160 kS/s hızında 0–4095 ADC sayımlarıdır. Beklenen metin `expectedText`,
kanal ayarları `parameters` alanındadır.
