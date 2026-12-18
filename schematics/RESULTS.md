# Li-Fi verici ve alıcı devreleri

Bursa Teknik Üniversitesi · Elektronik Devreler I · Tasarım Ödevi · 2026

**ngspice 47, 27 °C.** Alıcıda TIA bant genişliği 156,25 kHz, yüksek geçiren filtrenin kesimi 343,46 Hz ve ikinci katın kazancı 6,000 V/V çıktı. Filtre, ödevdeki 100–500 Hz aralığında. Vericinin 75,76 mA tepe akımı, 70–75 mA hedefinin üst sınırını 0,76 mA aşıyor.

Bunlar benzetim sonuçlarıdır. Alıcıya uygulanan 10 µA, devre tasarımındaki 15 cm optik bağlantı tahminidir. Fiziksel mesafe, bit hatası ve gerçek kartın osiloskop izleri bu çalışmada ölçülmedi.

| Devre | Düzenlenebilir LTspice çizimi | A4 yatay, 300 dpi | Vektör çizim | ngspice |
|---|---|---|---|---|
| Verici | [tx.asc](tx.asc) | [tx.png](tx.png) | [tx.svg](../web/public/schematics/tx.svg) | [tx.cir](tx.cir) |
| Alıcı | [rx.asc](rx.asc) | [rx.png](rx.png) | [rx.svg](../web/public/schematics/rx.svg) | [rx.cir](rx.cir) |

## Verici

**LED direnci.** 5 V besleme, 1,35 V LED gerilimi, 0,20 V doyum gerilimi ve 72 mA hedef akımla

`R_LED = (5 − 1,35 − 0,20) / 0,072 = 47,92 Ω`

E12 serisinden 47 Ω seçilince aynı varsayımlarla akım 73,40 mA olur. PB4 çıkışında tekrarlanan Manchester bitleri `10`, yarım bitlerde sırasıyla düşük, yüksek, yüksek ve düşük seviye üretir. Veri hızı 10 kbit/s, yarım bit 50 µs, görev oranı %50’dir.

| Büyüklük | El hesabı | ngspice |
|---|---:|---:|
| LED akımı | ≈73 mA | 75,73 mA iletimde, 75,76 mA tepe |
| Q1 baz akımı | ≈5,2 mA, R_BE ihmal edilirse | 5,175 mA, R_BE akımı çıkarıldı |
| Zorlanmış β | ≈14 | 14,63 |
| V_BE / V_CE | 0,85 / 0,10–0,20 V | 0,829 / 0,122 V |
| R_LED gücü, tepe / ortalama | 0,25 / 0,125 W | 0,270 / 0,135 W |

**Akım farkı.** TSAL6200 modeli 100 mA’de 1,350 V verdi. 100 µs anında LED üzerinde 1,319 V ve Q1 üzerinde 0,122 V ölçüldü. İki düşüm de direnç hesabında kullanılan değerlerden küçük olduğu için akım yaklaşık %3,8 daha yüksek. Baz, kolektörden 0,707 V daha pozitif ve iki eklem de doğru kutuplu. Q1 doyumda. Dirençteki anlık güç ¼ W’ı aşıyor. Ortalama güç hesabı yalnızca %50 görev oranlı iletimi kapsıyor.

![PB4 gerilimi ve TSAL6200 akımı](../web/public/schematics/tx_led_current.svg)

## Alıcı

BPW34’ün katodu U2B’nin 6. ucuna, anodu GND’ye bağlı. Modelde ters kutuplu diyot, 33 pF eklem kapasitesi ve akım kaynakları paralel. 5 µA ortam akımına 100 Hz’de 1 µA tepe genlikli sinüs ve 0–10 µA Manchester darbeleri eklendi. Girişteki 5 pF kart kapasitesi ile yükseltecin 6 pF ortak ve 3 pF diferansiyel giriş kapasitesi toplamı yaklaşık 47 pF’a çıkarıyor.

**Geri besleme.** 10 µA işarette 0,22 V değişim için `R_F = ΔV / ΔI = 0,22 / 10 µA = 22 kΩ`. Işık arttığında U2B çıkışı yükselir. 5 µA ortam ışığı tek başına TIA çıkışını 1,65 V’tan yaklaşık 1,76 V’a taşır. 47 pF geri besleme kapasitesiyle `1 / (2π R_F C_F) = 153,92 kHz`. Beklenen yükselme süresi 50 µs’lik yarım bitten çok kısadır.

**Yüksek geçiren filtre.** `τ = R_HPF C_HPF = 4,7 kΩ × 100 nF = 470 µs` ve `f_c = 1 / (2π τ) = 338,63 Hz`. Bu seçim 100 Hz dalgalanmayı yaklaşık 11 dB bastırırken 5 kHz bileşenini büyük ölçüde geçirir. En uzun sabit Manchester düzeyinde 100 µs boyunca ideal üstel azalma `1 − exp(−100 / 470) = %19,2` olur.

**Kazanç ve ADC.** R1, Vmid’e bağlıdır. U2A’nın Vmid’e göre kazancı `1 + (R2 ∥ R3) / R1 = 1 + 50 / 10 = 6`; R2 ve R3 paralel bağlı iki 100 kΩ’dur. ADC girişindeki 1 kΩ ve 1 nF için `1 / (2π R_ADC C_ADC) = 159,15 kHz`.

| Büyüklük | El hesabı | ngspice |
|---|---:|---:|
| Vmid, DC | 1,65 V | 1,64999 V |
| TIA akım-gerilim kazancı | 22 kΩ | 21,991 kΩ, 5 kHz’de |
| TIA bant genişliği | ≈154 kHz | 156,25 kHz |
| TIA yükselme süresi, yaklaşık %10–90 | 2,3 µs | 2,21 µs |
| HPF kesim frekansı | ≈339 Hz | 343,46 Hz |
| HPF genlik oranı, 50 Hz / 100 Hz / 5 kHz | 0,15 / 0,28 / 0,998 | 0,146 / 0,280 / 0,998 |
| U2A kazancı, 5 kHz | 6 V/V | 5,9997 V/V |
| U2A bant genişliği | 1,67 MHz | 2,620 MHz |
| ADC giriş filtresi | ≈159 kHz | 159,15 kHz |

AC taramasında 1 µA uyarım kullanıldı. Kesim eşiği TIA için 22 kΩ, HPF ve ADC filtresi için 1 V/V, U2A için 6 V/V değerinin 1/√2 katıdır. HPF oranı V(HPF)/V(TIA_OUT), U2A oranı ise [V(OUTA) − V(Vmid)] / [V(HPF) − V(Vmid)] olarak hesaplandı.

![TIA, HPF ve kazanç katının frekans yanıtı](../web/public/schematics/rx_bode.svg)

**Bant genişliği farkları.** TIA hesabı yalnız R_F ve C_F’yi içerir. Tam modelde sonlu 10 MHz kazanç-bant genişliği ve giriş kapasiteleri de etkilidir. HPF ölçümünde Vmid’in sonlu empedansı kesimi yukarı kaydırdı. Ayrı bir kontrol koşusunda Vmid ideal 1,65 V kaynağına bağlanınca 338,65 Hz elde edildi. U2A’da giriş kapasiteleriyle yaklaşık 1,40 MHz’de 1,38 dB tepe oluştu. Modelden yalnız Ccm ve Cdiff çıkarılınca bant genişliği 1,754 MHz’e döndü. Bu yüzden 2,746 MHz değeri basitleştirilmiş modele özgüdür.

## TIA ve filtre çıkışlarının karşılaştırılması

![TIA_OUT ve HPF aynı gerilim ölçeğinde, ADC aynı zaman ekseninde](../web/public/schematics/rx_waveforms.svg)

9–10 ms aralığında TIA_OUT ortalaması 1,864 V, HPF ortalaması 1,656 V oldu. Filtre ortam ışığının DC kaymasını gideriyor. Turuncu izde, her sabit düzey boyunca gerilimin Vmid’e doğru azaldığı görülüyor. 100 Hz bileşeni kısmen kalıyor.

| Düğüm | En düşük | En yüksek | Tepeden tepeye |
|---|---:|---:|---:|
| TIA_OUT | 1,748 V | 1,981 V | 232,54 mV |
| HPF | 1,536 V | 1,777 V | 241,11 mV |
| ADC | 0,959 V | 2,403 V | 1,444 V |

**Genlik farkı.** El hesabı TIA’da 220 mV ve ADC’de 1,32 V düzey farkı öngörüyor. 9,4 ve 9,5 ms’de iki ardışık sabit düzeyin ortasından örnek alınca bu farklar 221,33 mV ve 1,320 V çıktı. Tablodaki 1 ms’lik en büyük ve en küçük değerler arasındaki fark, 100 Hz dalgalanmayı ve HPF’nin kenar sonrasındaki geçici tepkisini de içeriyor. Bu nedenle ADC’de ölçülen 1,444 V tepeden tepeye değer, tasarımdaki yaklaşık 1,32 V’tan büyük.

**Laboratuvar karşılaştırması.** Alıcı GND’sini ortak referans alarak DC kuplajda CH1’i U2B çıkışına (7), CH2’yi U2A’nın pozitif girişine (3) bağlayın. CH1 yükselen kenarında tetikleyin. Grafikteki 100 µs/bölme ayarıyla aynı veri dizisini gözleyin. Gerçek osiloskop ekran görüntüsünü ve 15 cm bağlantı denemesini rapora ayrıca ekleyin.

## Tekrarlama ve model seçimi

Proje kökünden aşağıdaki komutlar sayısal ölçümleri terminale, ham tabloları geçici bir dizine yazar.

```sh
root="$PWD"
output="$(mktemp -d)"
(cd "$output" && ngspice -b "$root/schematics/tx.cir" && ngspice -b "$root/schematics/rx.cir")
printf '%s\n' "$output"
```

`tx_time.dat`, `rx_time.dat` ve `rx_ac.dat` ilk satırda sütun adlarını içerir. Zaman saniye, frekans Hz, gerilim V, akım A ve transimpedans Ω cinsindendir. Grafiklerin PNG kopyaları SVG’lerle aynı klasördedir.

[LTspice](https://www.analog.com/en/resources/design-tools-and-calculators/ltspice-simulator.html) çiziminde Q1 yerleşik 2N2222, ngspice dosyasında yaklaşık 2N2222A modelidir. Akım ve anahtarlama süreleri farklı çıkabilir. `rx.asc` geçici rejimle açılır. AC analizi için `.tran` satırını `.ac dec 400 1 10Meg` ile değiştirin. İki çizimin uçları LTspice sembol kitaplığıyla statik olarak denetlendi. Bu Mac’te Rosetta bulunmadığından LTspice çalıştırılmadı.

Her iki alıcıda da RR10M, besleme raylarında sınırlanan tek kutuplu bir modeldir. Açık çevrim kazancı 100 000, kutbu 100 Hz’dir. Çıkış akımı sınırı, büyük işaret eğim sınırı ve gürültü modellenmez.

**Microchip modeline geçiş.** [MCP6022](https://www.microchip.com/en-us/product/mcp6022) veya [MCP6002](https://www.microchip.com/en-us/product/mcp6002) için üreticinin SPICE dosyasını devrenin yanına koyun. `.include "dosya.lib"` satırında gerçek dosya adını kullanın. Önce modeldeki `.SUBCKT` adını ve uç sırasını okuyun. Tek kanallı modelin sırası `+IN −IN VDD VSS OUT` ise LTspice’ta U2A ve U2B’nin Value alanını, ngspice’ta XU2A ve XU2B’nin son alanını bu adla değiştirin. Sıra farklıysa uçları bir ara alt devreyle eşleyin. Sekiz uçlu çift modelde tek örnek kullanın ve üreticinin sırasını izleyin. Kartta 1 OUTA, 2 INA−, 3 INA+, 4 VSS, 5 INB+, 6 INB−, 7 OUTB, 8 VDD’dir. MCP6002’nin GBW değeri 1 MHz olduğundan iki analizi de yeniden çalıştırın.
