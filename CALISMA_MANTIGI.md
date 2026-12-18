# Li-Fi Prototipi – Sistem Nasıl Çalışır?

```
 PC terminali ──UART 115200──► [TX STM32] ──PB4──► [2N2222A] ──► IR LED 940 nm ~~~ışık 15+ cm~~~► BPW34 ──► [TIA] ──► [HPF] ──► [Kazanç ×6] ──► [ADC 160 kS/s] ──► [RX STM32] ──UART──► PC terminali
```

## 1. Verici (TX)
1. **Metni almak:** Bilgisayarda yazdığın satır ST-LINK'in sanal COM portu üzerinden STM32'nin USART2'sine gelir (115200 baud).
   Enter'a basınca mesaj tamamlanmış olur.
2. **Çerçeve kurmak:** Yazılım mesajı bir paketin içine koyar:

   | Önsöz | Senkron | Uzunluk | Veri | CRC-16 |
   |---|---|---|---|---|
   | 0xAA ×4 | 0x2D 0xD4 | 1 bayt | 1–64 bayt | 2 bayt |

   - **Önsöz:** alıcının filtresinin ve eşiğinin oturması için 32 bitlik düzenli bir kare dalga.
   - **Senkron kelimesi:** alıcıya "veri şimdi başlıyor" der.
   - **CRC-16:** hatalı gelen paketi yakalar.
3. **Manchester kodlama (IEEE 802.3):** Her bit ikiye bölünür, her yarı 50 µs sürer.
   - "0" = önce yüksek sonra alçak (bitin ortasında düşen kenar).
   - "1" = önce alçak sonra yüksek (bitin ortasında yükselen kenar).
   ```
   bit:     1     0     1     1     0
   LED:  ___‾‾‾‾‾‾______‾‾‾___‾‾‾‾‾‾___
            ↑     ↓     ↑     ↑     ↓   ↑ = 1 (yükselen kenar), ↓ = 0 (düşen kenar)
   ```
   Neden Manchester?
   - Her bitte yarı süre yüksek, yarı süre alçaktır. Sinyalin ortalaması (DC) hep sabittir, bu yüzden alıcıdaki yüksek geçiren filtre sinyali bozmaz.
   - Uzun "000…" ya da "111…" dizileri olmaz.
   - Her bitteki kenar, alıcının saatini vericiye kendiliğinden uydurur.
4. **Donanım zamanlayıcı kesmesi:** TIM2 her 50 µs'de bir kesme üretir (32 MHz / 1600).
   - Kesme rutini sıradaki yarım biti PB4 bacağına yazar.
   - 50 µs'lik yarım bit 10 000 bit/s veri hızı demektir. Ödevin "en az 10 kHz" şartı sağlanır.
5. **Transistörlü sürücü:** STM32 bacağı en fazla birkaç mA verebilir, LED'in ise ~73 mA'ya ihtiyacı var.
   - PB4 yüksekken 470 Ω üzerinden 2N2222A'nın tabanına ~5 mA akar ve transistör tam iletime (doyuma) girer.
   - LED akımı +5V → 47 Ω → LED → transistör → GND yolundan geçer.
   - 47 Ω direnç bu akımı ~73 mA ile sınırlar: (5 − 1,35 − 0,2) / 47.
   - 10 kΩ'luk taban direnci, kart açılırken bacak boşta kaldığında LED'i sönük tutar.
6. **IR LED** 940 nm kızılötesi ışık yayar: göz görmez, telefon kamerası görür. 15 cm'de fotodiyota ~2,3 W/m² ışık düşer.

## 2. Alıcı (RX)
1. **Fotodiyot (BPW34), ters kutuplu:** Katodu op-amp'ın 1,65 V'ta tutulan girişine, anodu GND'ye bağlı. Yani diyot 1,65 V ters gerilim altında.
   - Gelen ışık diyotta ışık şiddetiyle orantılı bir ters akım üretir: 15 cm'de ~10 µA.
   - Ters kutuplama diyotun iç kapasitesini 70 pF'tan ~33 pF'a düşürür. Diyot böylece daha hızlı tepki verir; ödevin istediği de bu.
2. **Transimpedans yükselteci (TIA, MCP6022'nin B yarısı):** Akımı gerilime çevirir.
   - Çıkış = 1,65 V + I × 22 kΩ, yani 1 µA başına 22 mV.
   - Op-amp fotodiyotun gerilimini sabit tuttuğu için diyot kapasitesi hızı düşürmez.
   - 47 pF kondansatör devreyi kararlı tutar ve bant genişliğini ~154 kHz ile sınırlar. Bu, 20 kHz'lik yarım bitler için fazlasıyla yeterli.
3. **Yüksek geçiren filtre (HPF, 100 nF + 4,7 kΩ, fc ≈ 339 Hz):** TIA çıkışında iki şey vardır:
   - ortam ışığının sabit (DC) kısmı ve şebekeden gelen 100 Hz titreşim,
   - bizim 5–10 kHz'lik verimiz.

   HPF DC'yi tamamen, 100 Hz'i ~3,5 kat (−11 dB) zayıflatır ve veriyi neredeyse hiç değiştirmeden geçirir. Sinyal 1,65 V etrafında ortalanır.
4. **Kazanç katı (MCP6022'nin A yarısı, ×6):** Sinyali ADC'nin rahat okuyacağı seviyeye büyütür: 15 cm'de ~1,3 V p-p. Geri besleme direnci, paralel bağlı iki 100 kΩ'dur (50 kΩ).
   R1 (10 kΩ) 1,65 V'a döndüğü için DC seviye değişmez, sadece veri büyür.
5. **ADC örnekleme:** TIM2 saniyede 160 000 kez ADC'yi tetikler, ADC A0 (PA0) bacağını 12 bit çözünürlükle okur.
   - Bu, her yarım bit için 8 örnek demek.
   - DMA örnekleri işlemciyi yormadan bir tampona yazar. Her 32 örnekte bir kesme gelir ve yazılım örnekleri işler.
6. **Manchester çözme:**
   1. **Uyarlanır eşik:** yazılım sinyalin tepe ve çukurunu izler, eşiği ikisinin tam ortasına koyar. Kalan 100 Hz dalgalanmasını ve mesafe değişimini de böyle takip eder.
   2. **Kenar aralıklarını ölçme:** iki kenar arası ~8 örnekse yarım bit, ~16 örnekse tam bittir.
   3. **Bit kararı:** bit ortasındaki kenar yükseliyorsa "1", düşüyorsa "0".
   4. **Saat senkronu:** her kenarda alıcı yeniden hizalanır. Bu yüzden iki kartın saatleri arasındaki ±%2'lik fark sorun olmaz.
   5. **Paketi okuma:** senkron kelimesi bulununca uzunluk, veri ve CRC okunur.
7. **Doğrulama ve gösterme:** CRC tutarsa metin alıcı terminalinde `[RX] (24 bayt, CRC OK) …` olarak yazılır, kartın yeşil LD3 LED'i bir kez yanar.
   Tutmazsa `CRC hatasi` yazılır.

## 3. Önemli sayılar (rapor için)
| Büyüklük | Değer | Formül |
|---|---|---|
| R_LED | 47 Ω → 73 mA | (5 − 1,35 − 0,2) / I |
| R_B | 470 Ω → 5,2 mA, β_zorlanmış ≈ 14 | (3,3 − 0,85) / R_B |
| TIA kazancı (R_F) | 22 kΩ → 22 mV/µA | V = 1,65 + I·R_F |
| C_F / TIA bandı | 47 pF → 154 kHz | 1 / (2π·R_F·C_F) |
| HPF kesimi | 339 Hz | 1 / (2π·4,7 kΩ·100 nF) |
| Kazanç katı | ×6 | 1 + (100k ∥ 100k) / 10k = 1 + 50k / 10k |
| ADC girişindeki sinyal | 15 cm ≈ 1,3 V p-p · 30 cm ≈ 0,33 V p-p | I·R_F·6 |
| Veri hızı | 10 kbit/s (yarım bit 50 µs) | 32 MHz / 1600 |
| Örnekleme | 160 kS/s (yarım bit başına 8 örnek) | 32 MHz / 200 |
